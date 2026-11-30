import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { requireDocumentNonce } from "../security/document-policy.ts";
import "./globals.css";
import "./workspace-design.css";
import {WorkspaceFrame} from './workspace-frame';
import {workspaceRuntimeMode} from '../server/workspace-runtime-mode';
import {productionReleaseScope} from '../security/production-release-policy';
import compatibility from '../../release/compatibility.json';

export const metadata: Metadata = {
  title: "Crest OS",
  description: "Crest Detailing internal workspace",
  applicationName: "Crest OS",
  appleWebApp: { capable: true, title: "Crest OS", statusBarStyle: "default" },
  icons: {
    icon: { url: "/brand/crest-detailing.png", type: "image/png", sizes: "1254x1254" },
    apple: { url: "/brand/crest-detailing.png", sizes: "1254x1254" }
  },
  robots: { index: false, follow: false }
};

export const viewport: Viewport = { themeColor: "#141414" };

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  requireDocumentNonce(await headers());
  return <html lang="en"><body><WorkspaceFrame workspaceMode={workspaceRuntimeMode()} releaseScope={productionReleaseScope(compatibility)??'scheduling'}>{children}</WorkspaceFrame></body></html>;
}
