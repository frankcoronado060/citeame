"use client";

import { useState } from "react";
import { useMessages } from "@/i18n/client";
import { Button } from "./ui";

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const { m } = useMessages();
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(`${window.location.origin}${path}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? m.common.copied : m.common.copyLink}
    </Button>
  );
}
