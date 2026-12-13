import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { requireDocumentNonce } from "../security/document-policy.ts";
import "./globals.css";
import "./workspace-design.css";
import "./workspace-materials.css";
import "./owner-records.css";
import "./outreach.css";
import {WorkspaceFrame} from './workspace-frame';
import {workspaceRuntimeMode,workspaceOwnerRecords} from '../server/workspace-runtime-mode';
import {productionReleaseScope} from '../security/production-release-policy';
import compatibility from '../../release/compatibility.json';

export const metadata: Metadata = {
  title: "Crest OS",
  description: "Crest Detailing internal workspace",
  applicationName: "Crest OS",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Crest OS", statusBarStyle: "default" },
  icons: {
    icon: { url: "/brand/crest-app-192.png", type: "image/png", sizes: "192x192" },
    apple: { url: "/brand/crest-app-180.png", sizes: "180x180" }
  },
  robots: { index: false, follow: false }
};

export const viewport: Viewport = {
  themeColor: "#141414",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  requireDocumentNonce(await headers());
  return <html lang="en"><body><WorkspaceFrame ownerRecords={workspaceOwnerRecords()} workspaceMode={workspaceRuntimeMode()} releaseScope={productionReleaseScope(compatibility)??'scheduling'}>{children}</WorkspaceFrame></body></html>;
}
