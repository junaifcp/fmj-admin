// Pause, resume, cancel and duplicate for the campaigns list and report (2.4). Each
// success lays the answer over the cached campaign and reads the lists again.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { marketingAdminApi, marketingErrorOf } from "@/api/marketingAdmin";
import type { MarketingCampaign } from "@/types/marketing";
import { describeMarketingError } from "./marketingText";
import { campaignEditPath } from "./paths";

export function useCampaignActions() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const refresh = (c: MarketingCampaign) => {
    // The answer has no template, list or admin names: keep the ones already loaded.
    queryClient.setQueryData<MarketingCampaign>(["marketing-campaign", c._id], (old) => (old ? { ...old, ...c } : old));
    queryClient.invalidateQueries({ queryKey: ["marketing-campaign", c._id] });
    queryClient.invalidateQueries({ queryKey: ["marketing-campaign-report", c._id] });
    queryClient.invalidateQueries({ queryKey: ["marketing-recipients", c._id] });
    queryClient.invalidateQueries({ queryKey: ["marketing-campaigns"] });
    queryClient.invalidateQueries({ queryKey: ["marketing-overview"] });
  };
  const onError = (err: unknown) => toast.error(describeMarketingError(marketingErrorOf(err)));

  const pause = useMutation({
    mutationFn: (id: string) => marketingAdminApi.pauseCampaign(id),
    onSuccess: (c) => {
      refresh(c);
      toast.success(`Paused "${c.name}". Nothing more goes out until you resume it.`);
    },
    onError,
  });
  const resume = useMutation({
    mutationFn: (id: string) => marketingAdminApi.resumeCampaign(id),
    onSuccess: (c) => {
      refresh(c);
      toast.success(`Resumed "${c.name}"`);
    },
    onError,
  });
  const cancel = useMutation({
    mutationFn: (id: string) => marketingAdminApi.cancelCampaign(id),
    onSuccess: (c) => {
      refresh(c);
      toast.success(`Cancelled "${c.name}"`);
    },
    onError,
  });
  const duplicate = useMutation({
    mutationFn: (id: string) => marketingAdminApi.duplicateCampaign(id),
    onSuccess: (c) => {
      queryClient.invalidateQueries({ queryKey: ["marketing-campaigns"] });
      toast.success(`Made "${c.name}"`);
      navigate(campaignEditPath(c._id));
    },
    onError,
  });

  return { pause, resume, cancel, duplicate };
}
