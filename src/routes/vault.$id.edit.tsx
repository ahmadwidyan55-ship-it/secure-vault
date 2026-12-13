import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ItemForm } from "@/components/ItemForm";
import { useVault } from "@/lib/vault";

export const Route = createFileRoute("/vault/$id/edit")({
  head: () => ({
    meta: [
      { title: "Edit credential — SecureVault" },
      { name: "description", content: "Edit an encrypted credential." },
      { property: "og:title", content: "Edit credential — SecureVault" },
      { property: "og:description", content: "Edit an encrypted credential." },
    ],
  }),
  component: EditPage,
});

function EditPage() {
  return (
    <AppShell title="Edit credential">
      <EditBody />
    </AppShell>
  );
}

function EditBody() {
  const { id } = Route.useParams();
  const { items } = useVault();
  const it = items.find((i) => i.id === id);
  if (!it)
    return (
      <p className="text-center text-muted-foreground">
        Credential not found. <Link to="/vault" className="text-primary">Back to vault</Link>
      </p>
    );
  return <ItemForm id={id} initial={{ ...it }} />;
}
