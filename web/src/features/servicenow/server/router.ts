import { z } from "zod";
import {
  createTRPCRouter,
  protectedOrganizationProcedure,
} from "@/src/server/api/trpc";
import { throwIfNoOrganizationAccess } from "@/src/features/rbac/utils/checkOrganizationAccess";
import { TRPCError } from "@trpc/server";
import { validateGmud } from "./servicenowService";

const urlSchema = z.url();

const ServiceNowConfigInput = z
  .object({
    orgId: z.string(),
    requireGmud: z.boolean().default(true),
    stsUrl: z.string(),
    clientId: z.string(),
    secretManagerArn: z.string(),
    changeApiUrl: z.string(),
    correlationIdHeader: z.string(),
    apiKeyHeader: z.string(),
  })
  .superRefine((data, ctx) => {
    if (!data.requireGmud) return;
    if (!urlSchema.safeParse(data.stsUrl).success)
      ctx.addIssue({ code: "custom", message: "STS URL inválida", path: ["stsUrl"] });
    if (!data.clientId)
      ctx.addIssue({ code: "custom", message: "Client ID obrigatório", path: ["clientId"] });
    if (!data.secretManagerArn)
      ctx.addIssue({ code: "custom", message: "Secret Manager ARN obrigatório", path: ["secretManagerArn"] });
    if (!urlSchema.safeParse(data.changeApiUrl).success)
      ctx.addIssue({ code: "custom", message: "Change API URL inválida", path: ["changeApiUrl"] });
    if (!data.correlationIdHeader)
      ctx.addIssue({ code: "custom", message: "Correlation ID Header obrigatório", path: ["correlationIdHeader"] });
    if (!data.apiKeyHeader)
      ctx.addIssue({ code: "custom", message: "API Key Header obrigatório", path: ["apiKeyHeader"] });
  });

export const serviceNowRouter = createTRPCRouter({
  getConfig: protectedOrganizationProcedure
    .input(z.object({ orgId: z.string() }))
    .query(async ({ input, ctx }) => {
      throwIfNoOrganizationAccess({
        session: ctx.session,
        organizationId: input.orgId,
        scope: "organization:update",
      });

      return ctx.prisma.serviceNowIntegration.findUnique({
        where: { orgId: input.orgId },
        select: {
          id: true,
          stsUrl: true,
          clientId: true,
          secretManagerArn: true,
          changeApiUrl: true,
          correlationIdHeader: true,
          apiKeyHeader: true,
          requireGmud: true,
          updatedAt: true,
        },
      });
    }),

  upsertConfig: protectedOrganizationProcedure
    .input(ServiceNowConfigInput)
    .mutation(async ({ input, ctx }) => {
      throwIfNoOrganizationAccess({
        session: ctx.session,
        organizationId: input.orgId,
        scope: "organization:update",
      });

      return ctx.prisma.serviceNowIntegration.upsert({
        where: { orgId: input.orgId },
        create: {
          orgId: input.orgId,
          stsUrl: input.stsUrl,
          clientId: input.clientId,
          secretManagerArn: input.secretManagerArn,
          changeApiUrl: input.changeApiUrl,
          correlationIdHeader: input.correlationIdHeader,
          apiKeyHeader: input.apiKeyHeader,
          requireGmud: input.requireGmud,
        },
        update: {
          stsUrl: input.stsUrl,
          clientId: input.clientId,
          secretManagerArn: input.secretManagerArn,
          changeApiUrl: input.changeApiUrl,
          correlationIdHeader: input.correlationIdHeader,
          apiKeyHeader: input.apiKeyHeader,
          requireGmud: input.requireGmud,
        },
      });
    }),

  deleteConfig: protectedOrganizationProcedure
    .input(z.object({ orgId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      throwIfNoOrganizationAccess({
        session: ctx.session,
        organizationId: input.orgId,
        scope: "organization:update",
      });

      await ctx.prisma.serviceNowIntegration.deleteMany({
        where: { orgId: input.orgId },
      });

      return true;
    }),

  validateGmud: protectedOrganizationProcedure
    .input(z.object({ orgId: z.string(), gmudId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const config = await ctx.prisma.serviceNowIntegration.findUnique({
        where: { orgId: input.orgId },
      });

      if (!config) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "Integração com ServiceNow não configurada para esta organização.",
        });
      }

      try {
        await validateGmud(config, input.gmudId);
      } catch (err) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: err instanceof Error ? err.message : "Erro ao validar GMUD",
        });
      }

      return { valid: true };
    }),
});
