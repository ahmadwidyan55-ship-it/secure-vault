import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ItemForm } from "@/components/ItemForm";

export const Route = createFileRoute("/vault/new")({
  head: () => ({
    meta: [
      { title: "New credential — SecureVault" },
      { name: "description", content: "Add an encrypted credential to your vault." },
      { property: "og:title", content: "New credential — SecureVault" },
      { property: "og:description", content: "Add an encrypted credential." },
    ],
  }),
  component: () => (
    <AppShell title="New credential">
      <ItemForm />
    </AppShell>
  ),
});
