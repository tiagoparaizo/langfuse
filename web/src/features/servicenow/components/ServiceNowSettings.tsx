import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "@/src/utils/api";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/src/components/ui/form";
import { Input } from "@/src/components/ui/input";
import { Button } from "@/src/components/ui/button";
import { Switch } from "@/src/components/ui/switch";
import Header from "@/src/components/layouts/header";
import { useQueryProjectOrOrganization } from "@/src/features/projects/hooks";
import { useEffect } from "react";
import { Card } from "@/src/components/ui/card";
import { CheckCircle } from "lucide-react";

const urlSchema = z.url();

const formSchema = z
  .object({
    requireGmud: z.boolean(),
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
      ctx.addIssue({ code: "custom", message: "Informe uma URL válida", path: ["stsUrl"] });
    if (!data.clientId.trim())
      ctx.addIssue({ code: "custom", message: "Campo obrigatório", path: ["clientId"] });
    if (!data.secretManagerArn.trim())
      ctx.addIssue({ code: "custom", message: "Campo obrigatório", path: ["secretManagerArn"] });
    if (!urlSchema.safeParse(data.changeApiUrl).success)
      ctx.addIssue({ code: "custom", message: "Informe uma URL válida", path: ["changeApiUrl"] });
    if (!data.correlationIdHeader.trim())
      ctx.addIssue({ code: "custom", message: "Campo obrigatório", path: ["correlationIdHeader"] });
    if (!data.apiKeyHeader.trim())
      ctx.addIssue({ code: "custom", message: "Campo obrigatório", path: ["apiKeyHeader"] });
  });

type FormValues = z.infer<typeof formSchema>;

export function ServiceNowSettings() {
  const { organization } = useQueryProjectOrOrganization();
  const orgId = organization?.id;

  const utils = api.useUtils();

  const { data: config, isLoading } = api.serviceNow.getConfig.useQuery(
    { orgId: orgId! },
    { enabled: Boolean(orgId) },
  );

  const upsertMutation = api.serviceNow.upsertConfig.useMutation({
    onSuccess: () => utils.serviceNow.getConfig.invalidate(),
  });

  const deleteMutation = api.serviceNow.deleteConfig.useMutation({
    onSuccess: () => {
      utils.serviceNow.getConfig.invalidate();
      form.reset({
        stsUrl: "",
        clientId: "",
        secretManagerArn: "",
        changeApiUrl: "",
        correlationIdHeader: "",
        apiKeyHeader: "",
        requireGmud: true,
      });
    },
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      stsUrl: "",
      clientId: "",
      secretManagerArn: "",
      changeApiUrl: "",
      correlationIdHeader: "",
      apiKeyHeader: "",
      requireGmud: true,
    },
  });

  useEffect(() => {
    if (config) {
      form.reset({
        stsUrl: config.stsUrl,
        clientId: config.clientId,
        secretManagerArn: config.secretManagerArn,
        changeApiUrl: config.changeApiUrl,
        correlationIdHeader: config.correlationIdHeader,
        apiKeyHeader: config.apiKeyHeader,
        requireGmud: config.requireGmud,
      });
    }
  }, [config, form]);

  const onSubmit = (values: FormValues) => {
    if (!orgId) return;
    upsertMutation.mutate({ orgId, ...values });
  };

  if (isLoading) return null;

  return (
    <div className="flex flex-col gap-6">
      <Header title="ServiceNow" />
      <p className="text-muted-foreground text-sm">
        Configure a integração com ServiceNow para validar GMUDs antes de
        promover prompts para produção.
      </p>

      {config && (
        <Card className="flex items-center gap-2 border-green-500 bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
          <CheckCircle className="h-4 w-4 shrink-0" />
          Integração configurada em{" "}
          {new Date(config.updatedAt).toLocaleDateString("pt-BR")}.
        </Card>
      )}

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="requireGmud"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-md border p-3">
                <div className="space-y-0.5">
                  <FormLabel>Exigir GMUD</FormLabel>
                  <FormDescription>
                    Quando habilitado, a GMUD é obrigatória e validada no
                    ServiceNow ao promover um prompt para produção. Quando
                    desabilitado, o campo pode ser preenchido mas não será
                    validado.
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="stsUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>STS URL</FormLabel>
                <FormDescription>
                  URL do endpoint de autenticação para obter o access_token via
                  client_credentials.
                </FormDescription>
                <FormControl>
                  <Input
                    placeholder="https://sts.exemplo.com/oauth/token"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="clientId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Client ID</FormLabel>
                <FormDescription>
                  Identificador do cliente OAuth para autenticação.
                </FormDescription>
                <FormControl>
                  <Input placeholder="seu-client-id" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="secretManagerArn"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Secret Manager ARN</FormLabel>
                <FormDescription>
                  ARN do secret no AWS Secrets Manager onde o client_secret está
                  armazenado.
                </FormDescription>
                <FormControl>
                  <Input
                    placeholder="arn:aws:secretsmanager:us-east-1:123456789012:secret:nome-do-secret"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="changeApiUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>URL da API de Mudanças</FormLabel>
                <FormDescription>
                  URL base da API de mudanças do ServiceNow. O número da GMUD
                  será concatenado ao final: <code>{"{url}/{gmudId}"}</code>.
                </FormDescription>
                <FormControl>
                  <Input
                    placeholder="https://api.servicenow.exemplo.com/v1/mudancas"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="correlationIdHeader"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Header de Correlation ID</FormLabel>
                <FormDescription>
                  Nome do header HTTP enviado com um UUID aleatório para
                  rastreamento da requisição.
                </FormDescription>
                <FormControl>
                  <Input placeholder="x-correlation-id" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="apiKeyHeader"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Header de API Key</FormLabel>
                <FormDescription>
                  Nome do header HTTP que receberá o Client ID como chave de
                  API.
                </FormDescription>
                <FormControl>
                  <Input placeholder="x-api-key" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex gap-2">
            <Button
              type="submit"
              loading={upsertMutation.isPending}
              disabled={!form.formState.isDirty}
            >
              {config ? "Atualizar" : "Salvar"}
            </Button>
            {config && (
              <Button
                type="button"
                variant="destructive"
                loading={deleteMutation.isPending}
                onClick={() => orgId && deleteMutation.mutate({ orgId })}
              >
                Remover integração
              </Button>
            )}
          </div>

          {upsertMutation.isError && (
            <p className="text-destructive text-sm">
              {upsertMutation.error.message}
            </p>
          )}
          {upsertMutation.isSuccess && (
            <p className="text-sm text-green-600">
              Configuração salva com sucesso.
            </p>
          )}
        </form>
      </Form>
    </div>
  );
}
