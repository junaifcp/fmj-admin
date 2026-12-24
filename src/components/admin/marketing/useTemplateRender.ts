// A saved template and its server render (GET /templates/:id, then POST /render).
import { useQuery } from "@tanstack/react-query";
import { marketingAdminApi } from "@/api/marketingAdmin";
import type { FooterKind } from "@/types/marketing";

export function useTemplateRender(templateId: string | null | undefined, footerKind: FooterKind = "user") {
  const template = useQuery({
    queryKey: ["marketing-template", templateId],
    queryFn: () => marketingAdminApi.getTemplate(templateId as string),
    enabled: !!templateId,
    staleTime: 60_000,
  });
  const t = template.data;
  const render = useQuery({
    queryKey: ["marketing-template-render", templateId, t?.version, t?.updatedAt, footerKind],
    queryFn: () =>
      marketingAdminApi.render({
        document: t!.document,
        subject: t!.subject,
        preheader: t!.preheader ?? "",
        footerKind,
      }),
    enabled: !!t && t._id === templateId,
    staleTime: 5 * 60_000,
  });
  return { template, render };
}
