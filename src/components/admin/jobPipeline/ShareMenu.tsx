// src/components/admin/jobPipeline/ShareMenu.tsx
// Admin job pipeline 3.5: the share kit in the job header. The UTM-tagged public link
// (utm_medium=admin_share, so shares are measured apart from invites), the WhatsApp text
// for groups and channels, a WhatsApp share, and the poster when it's ready.
import { Copy, Download, Link2, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import type { JobInsights } from "@/types/jobPipeline";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error(`Couldn't copy the ${what.toLowerCase()}`);
  }
}

export function ShareMenu({ share }: { share: JobInsights["share"] | undefined }) {
  const ready = !!share?.utmUrl;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={!ready} title={ready ? undefined : "This job has no public link yet"}>
          <Share2 className="mr-1.5 h-4 w-4" />
          Share
        </Button>
      </DropdownMenuTrigger>
      {share && share.utmUrl && (
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Links carry utm_medium=admin_share
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void copy(share.utmUrl!, "Job link")}>
            <Link2 className="mr-2 h-4 w-4" />
            Copy job link
          </DropdownMenuItem>
          {share.whatsappText && (
            <DropdownMenuItem onSelect={() => void copy(share.whatsappText!, "WhatsApp text")}>
              <Copy className="mr-2 h-4 w-4" />
              Copy WhatsApp text
            </DropdownMenuItem>
          )}
          {share.whatsappText && (
            <DropdownMenuItem asChild>
              <a href={`https://wa.me/?text=${encodeURIComponent(share.whatsappText)}`} target="_blank" rel="noreferrer noopener">
                <MessageCircle className="mr-2 h-4 w-4" />
                Share on WhatsApp
              </a>
            </DropdownMenuItem>
          )}
          {share.posterUrl && (
            <DropdownMenuItem asChild>
              <a href={share.posterUrl} target="_blank" rel="noreferrer noopener" download>
                <Download className="mr-2 h-4 w-4" />
                Download poster
              </a>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      )}
    </DropdownMenu>
  );
}
