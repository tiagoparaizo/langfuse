import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";
import { logger } from "@langfuse/shared/src/server";
import crypto from "crypto";

export type ServiceNowConfig = {
  stsUrl: string;
  clientId: string;
  secretManagerArn: string;
  changeApiUrl: string;
  correlationIdHeader: string;
  apiKeyHeader: string;
};

async function getClientSecret(secretManagerArn: string): Promise<string> {
  const client = new SecretsManagerClient({});
  const response = await client.send(
    new GetSecretValueCommand({ SecretId: secretManagerArn }),
  );
  if (!response.SecretString) {
    throw new Error("Secret value is empty");
  }
  try {
    const parsed = JSON.parse(response.SecretString) as Record<string, unknown>;
    if (typeof parsed.client_secret === "string") return parsed.client_secret;
  } catch {
    // not JSON — use raw string
  }
  return response.SecretString;
}

async function getAccessToken(config: ServiceNowConfig): Promise<string> {
  const clientSecret = await getClientSecret(config.secretManagerArn);

  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  });

  const response = await fetch(config.stsUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(
      `STS token request failed: ${response.status} ${response.statusText}`,
    );
  }

  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("No access_token in STS response");
  }

  return data.access_token;
}

export async function validateGmud(
  config: ServiceNowConfig,
  gmudId: string,
): Promise<void> {
  const accessToken = await getAccessToken(config);
  const correlationId = crypto.randomUUID();

  const url = `${config.changeApiUrl.replace(/\/$/, "")}/${gmudId}`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      [config.correlationIdHeader]: correlationId,
      [config.apiKeyHeader]: config.clientId,
      Authorization: accessToken,
    },
  });

  if (!response.ok) {
    logger.warn(
      `ServiceNow GMUD validation failed for ${gmudId}: ${response.status}`,
    );
    throw new Error(
      `GMUD ${gmudId} não encontrada ou inacessível (status ${response.status})`,
    );
  }

  const data = (await response.json()) as {
    state?: string;
    result?: { state?: string };
  };
  const state = data.state ?? data.result?.state;

  if (state?.toLowerCase() !== "implementar") {
    throw new Error(
      `GMUD ${gmudId} está no estado "${state ?? "desconhecido"}". É necessário o estado "implementar".`,
    );
  }
}
