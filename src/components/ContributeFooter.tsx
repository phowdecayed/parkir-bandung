import { Button } from "@/components/ui/button";
import Link from "next/link";
import { REPO_URL } from "@/data/data-meta";
import { cn } from "@/lib/utils";

function GithubMark() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="currentColor"
      data-icon="inline-start"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

/** Ajakan berkontribusi: proyek ini sumber terbuka dan datanya butuh bantuan warga. */
export function ContributeFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn("flex items-center justify-between gap-3 p-3", className)}
    >
      <p className="min-w-0 text-xs text-muted-foreground">
        Proyek sumber terbuka. Bantu perbaiki data dan kode.{" "}
        <Link href="/tentang" className="text-primary underline">
          Sumber data &amp; privasi
        </Link>
      </p>
      <Button
        variant="outline"
        size="sm"
        className="shrink-0 max-md:h-9"
        render={<a href={REPO_URL} target="_blank" rel="noopener noreferrer" />}
      >
        <GithubMark />
        Kontribusi di GitHub
        <span className="sr-only"> (membuka tab baru)</span>
      </Button>
    </footer>
  );
}
