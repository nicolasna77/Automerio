"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { ImageUp } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { OrganizationAvatar } from "@/components/organization-avatar";
import { authClient } from "@/lib/auth-client";
import { unwrap } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/utils";
import { squareImageBlob } from "@/lib/image-resize";
import {
  deleteOrganizationAction,
  removeOrganizationLogoAction,
  setOrganizationLogoAction,
} from "@/app/[locale]/dashboard/organization-actions";
import { TeamMembers } from "@/app/[locale]/dashboard/organization/team-members";
import { PendingInvitations } from "@/app/[locale]/dashboard/organization/pending-invitations";
import { InviteForm } from "@/app/[locale]/dashboard/organization/invite-form";
import type { OrganizationSummary } from "@/lib/organization";
import type { OrganizationTeam } from "@/lib/organization-team";

const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const AVATAR_SIZE = 256;

// Réglages d'une organisation, ouverts depuis le sélecteur de la barre
// latérale ou la liste de la page Organisations : avatar et nom (onglet Général), équipe et invitations (onglet
// Membres), suppression. L'équipe vient du layout : après chaque action,
// router.refresh() la relit et la fenêtre se met à jour sans se fermer.
export function OrganizationManageDialog({
  organization,
  team,
  canDelete,
  deleteBlockedReason,
  open,
  onOpenChange,
}: {
  organization: OrganizationSummary;
  team: OrganizationTeam;
  canDelete: boolean;
  // Pourquoi la suppression est impossible ; par défaut, la dernière
  // organisation à garder.
  deleteBlockedReason?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("Workspace.organization");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 sm:max-w-2xl">
        <DialogHeader className="pr-10">
          <DialogTitle>{t("manageTitle")}</DialogTitle>
          <DialogDescription>{t("manageDescription", { name: organization.name })}</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="general" className="flex min-h-0 flex-col">
          <TabsList aria-label={t("tabsLabel")}>
            <TabsTab value="general">{t("tabGeneral")}</TabsTab>
            <TabsTab value="members">
              {t("tabMembers")}
              <span className="text-xs tabular-nums text-muted-foreground">{team.members.length}</span>
            </TabsTab>
          </TabsList>

          <div className="-mx-6 min-h-0 overflow-y-auto overscroll-contain px-6">
            <TabsPanel value="general" className="space-y-6 pt-5 data-[hidden]:hidden">
              {!team.canManage && <p className="text-sm text-muted-foreground">{t("readOnly")}</p>}
              <AvatarField organization={organization} canEdit={team.canManage} />
              {/* Recréé à chaque ouverture et après un renommage : le champ repart
                  du nom enregistré, sans changer sa valeur initiale en cours de route. */}
              <NameField
                key={`${open}:${organization.id}:${organization.name}`}
                organization={organization}
                canEdit={team.canManage}
              />
              {team.myRole === "owner" && (
                <DeleteSection
                  organization={organization}
                  canDelete={canDelete}
                  blockedReason={deleteBlockedReason}
                  onDeleted={() => onOpenChange(false)}
                />
              )}
            </TabsPanel>

            <TabsPanel value="members" className="space-y-6 pt-5 data-[hidden]:hidden">
              <TeamMembers
                organizationId={organization.id}
                canManage={team.canManage}
                canTransfer={team.canTransfer}
                members={team.members}
              />
              {team.invitations.length > 0 && (
                <section aria-labelledby="org-settings-invitations" className="space-y-3">
                  <h3 id="org-settings-invitations" className="text-sm font-semibold text-foreground">
                    {t("invitationsTitle")}
                  </h3>
                  <PendingInvitations
                    organizationId={organization.id}
                    canManage={team.canManage}
                    invitations={team.invitations}
                  />
                </section>
              )}
              {team.canManage && (
                <section aria-labelledby="org-settings-invite" className="space-y-3 border-t border-border pt-5">
                  <h3 id="org-settings-invite" className="text-sm font-semibold text-foreground">
                    {t("inviteTitle")}
                  </h3>
                  <InviteForm organizationId={organization.id} />
                </section>
              )}
            </TabsPanel>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function AvatarField({ organization, canEdit }: { organization: OrganizationSummary; canEdit: boolean }) {
  const router = useRouter();
  const t = useTranslations("Workspace.organization");
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const errorId = `org-avatar-error-${organization.id}`;

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError(t("avatarNotAnImage"));
    if (file.size > MAX_SOURCE_BYTES) return setError(t("avatarTooLarge"));
    setError(null);

    startTransition(async () => {
      try {
        const blob = await squareImageBlob(file, AVATAR_SIZE).catch(() => {
          throw new Error(t("avatarFailed"));
        });
        const formData = new FormData();
        formData.set("logo", new File([blob], "avatar", { type: blob.type }));
        unwrap(await setOrganizationLogoAction(organization.id, formData));
        toast.success(t("avatarUpdated"));
        router.refresh();
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  }

  function handleRemove() {
    setError(null);
    startTransition(async () => {
      try {
        unwrap(await removeOrganizationLogoAction(organization.id));
        toast.success(t("avatarRemoved"));
        router.refresh();
      } catch (err) {
        setError(getErrorMessage(err));
      }
    });
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">{t("avatarLabel")}</p>
      <div className="flex flex-wrap items-center gap-4">
        <OrganizationAvatar name={organization.name} logo={organization.logo} className="size-16 text-2xl" />
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={pending}
              onClick={() => inputRef.current?.click()}
              aria-describedby={error ? errorId : undefined}
            >
              {!pending && <ImageUp aria-hidden="true" data-icon="inline-start" />}
              {pending ? t("avatarUploading") : organization.logo ? t("avatarChange") : t("avatarChoose")}
            </Button>
            {organization.logo && (
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={handleRemove}>
                {t("avatarRemove")}
              </Button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={handleFile}
            />
          </div>
        )}
      </div>
      {canEdit && !error && <p className="text-xs text-muted-foreground">{t("avatarHelp")}</p>}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function NameField({ organization, canEdit }: { organization: OrganizationSummary; canEdit: boolean }) {
  const router = useRouter();
  const t = useTranslations("Workspace.organization");
  const tCommon = useTranslations("Common");
  const [isRenaming, setIsRenaming] = useState(false);

  async function handleRename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!trimmedName || trimmedName === organization.name) return;

    setIsRenaming(true);
    const { error } = await authClient.organization.update({
      organizationId: organization.id,
      data: { name: trimmedName },
    });
    setIsRenaming(false);

    if (error) {
      toast.error(error.message ?? t("renameError"));
      return;
    }
    toast.success(t("renamed"));
    router.refresh();
  }

  return (
    <form onSubmit={handleRename} className="space-y-2">
      <Label htmlFor="organization-name">{t("renameLabel")}</Label>
      <div className="flex gap-2">
        <Input
          id="organization-name"
          name="name"
          defaultValue={organization.name}
          required
          maxLength={80}
          disabled={!canEdit}
        />
        {canEdit && (
          <Button type="submit" variant="outline" loading={isRenaming}>
            {isRenaming ? tCommon("renaming") : tCommon("rename")}
          </Button>
        )}
      </div>
    </form>
  );
}

function DeleteSection({
  organization,
  canDelete,
  blockedReason,
  onDeleted,
}: {
  organization: OrganizationSummary;
  canDelete: boolean;
  blockedReason?: string | null;
  onDeleted: () => void;
}) {
  const t = useTranslations("Workspace.organization");
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <section aria-labelledby="org-settings-danger" className="space-y-2 border-t border-border pt-5">
      <h3 id="org-settings-danger" className="text-sm font-semibold text-foreground">
        {t("dangerTitle")}
      </h3>
      <Button type="button" variant="destructive" size="sm" disabled={!canDelete} onClick={() => setConfirmDelete(true)}>
        {t("deleteAction")}
      </Button>
      {!canDelete && <p className="text-xs text-muted-foreground">{blockedReason ?? t("keepOne")}</p>}
      <OrganizationDeleteDialog
        organization={organization}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onDeleted={onDeleted}
      />
    </section>
  );
}

// Confirmation de suppression, partagée par la fenêtre de réglages et la
// liste de la page Organisations. `blockedReason` : la suppression est
// impossible (solutions en cours, dernière organisation) ; la fenêtre le dit
// et ne propose que de fermer. Le serveur revérifie tout.
export function OrganizationDeleteDialog({
  organization,
  open,
  onOpenChange,
  onDeleted,
  blockedReason = null,
}: {
  organization: OrganizationSummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
  blockedReason?: string | null;
}) {
  const router = useRouter();
  const t = useTranslations("Workspace.organization");
  const tCommon = useTranslations("Common");
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    try {
      unwrap(await deleteOrganizationAction(organization.id));
      toast.success(t("deleted", { name: organization.name }));
      onOpenChange(false);
      onDeleted?.();
      router.refresh();
    } catch (err) {
      toast.error(getErrorMessage(err, t("deleteError")));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("deleteTitle", { name: organization.name })}</AlertDialogTitle>
          <AlertDialogDescription>{blockedReason ?? t("deleteDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>{blockedReason ? tCommon("close") : tCommon("cancel")}</AlertDialogCancel>
          {!blockedReason && (
            <AlertDialogAction variant="destructive" onClick={handleDelete} loading={isDeleting}>
              {isDeleting ? tCommon("deleting") : tCommon("delete")}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
