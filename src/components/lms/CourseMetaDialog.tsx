import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useUpdateCourse, type LmsCourse } from "@/hooks/useLms";
import { ACCESS_OPTIONS, EXPERTISE_OPTIONS, STATUS_OPTIONS, nextStartReminderSince, ANNOUNCED_DURATION_ERROR, parseAnnouncedDuration } from "@/lib/lmsCourseMeta";
import { useToast } from "@/hooks/use-toast";
import { toastError } from "@/lib/toastError";
import { useActiveFormationConfigs } from "@/hooks/useFormationConfigs";
import CourseIntegrationStatus from "@/components/lms/CourseIntegrationStatus";
import CourseCoverField from "@/components/lms/CourseCoverField";
import CourseTaglineField from "@/components/lms/CourseTaglineField";
import CourseDurationField from "@/components/lms/CourseDurationField";
import { uploadCourseCover } from "@/lib/lmsCourseCover";
import { parseBrevoListId } from "@/lib/academyNewsletter";

const NO_EXPERTISE = "none";
const NO_FORMATION = "none";

type Props = {
  course: LmsCourse | null;
  onClose: () => void;
};

export default function CourseMetaDialog({ course, onClose }: Props) {
  const updateCourse = useUpdateCourse();
  const { toast } = useToast();
  const [description, setDescription] = useState("");
  const [tagline, setTagline] = useState("");
  const [duration, setDuration] = useState("0");
  const [expertise, setExpertise] = useState(NO_EXPERTISE);
  const [access, setAccess] = useState("gratuit");
  const [status, setStatus] = useState("draft");
  const [isFeatured, setIsFeatured] = useState(false);
  const [startReminder, setStartReminder] = useState(false);
  const [brevoListId, setBrevoListId] = useState("");
  const [formationConfigId, setFormationConfigId] = useState(NO_FORMATION);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [landingPosition, setLandingPosition] = useState("");
  const [saving, setSaving] = useState(false);
  const { data: formationConfigs = [] } = useActiveFormationConfigs();

  useEffect(() => {
    if (!course) return;
    setDescription(course.description ?? "");
    setTagline(course.public_tagline ?? "");
    setDuration(String(course.estimated_duration_minutes ?? 0));
    setExpertise(course.expertise ?? NO_EXPERTISE);
    setAccess(course.access_type ?? "gratuit");
    setStatus(course.status);
    setIsFeatured(course.is_featured ?? false);
    setStartReminder(!!course.start_reminder_since);
    setBrevoListId(course.brevo_list_id != null ? String(course.brevo_list_id) : "");
    setFormationConfigId(course.formation_config_id ?? NO_FORMATION);
    setCoverUrl(course.cover_image_url ?? null);
    setCoverFile(null);
    setLandingPosition(course.landing_position != null ? String(course.landing_position) : "");
  }, [course]);

  const handleSave = async () => {
    if (!course || saving) return;
    const trimmedPosition = landingPosition.trim();
    const parsedPosition = trimmedPosition === "" ? null : Number(trimmedPosition);
    if (parsedPosition !== null && (!Number.isInteger(parsedPosition) || parsedPosition < 1)) {
      toast({ title: "Ordre sur la landing invalide", description: "Indiquez un nombre entier à partir de 1, ou laissez vide.", variant: "destructive" });
      return;
    }
    const parsedDuration = parseAnnouncedDuration(duration);
    if (parsedDuration === null) {
      toast({ title: "Durée annoncée invalide", description: ANNOUNCED_DURATION_ERROR, variant: "destructive" });
      return;
    }
    // La liste Brevo ne concerne que les formations gratuites ; vide = aucun envoi.
    const parsedListId = access === "gratuit" ? parseBrevoListId(brevoListId) : null;
    if (access === "gratuit" && brevoListId.trim() !== "" && parsedListId === null) {
      toast({ title: "Liste Brevo invalide", description: "Indiquez le numéro de la liste (nombre entier), ou laissez vide.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const imageUrl = coverFile ? await uploadCourseCover(coverFile, course.id) : coverUrl;
      setCoverUrl(imageUrl);
      setCoverFile(null);
      // Le rappel ne concerne que les formations gratuites.
      const reminderSince = nextStartReminderSince(course.start_reminder_since, access === "gratuit" && startReminder);
      await updateCourse.mutateAsync({
        id: course.id,
        cover_image_url: imageUrl,
        public_tagline: tagline.trim() || null,
        estimated_duration_minutes: parsedDuration,
        description: description.trim() || null,
        expertise: expertise === NO_EXPERTISE ? null : expertise,
        access_type: access,
        status,
        is_featured: isFeatured,
        landing_position: parsedPosition,
        formation_config_id: formationConfigId === NO_FORMATION ? null : formationConfigId,
        brevo_list_id: parsedListId,
        ...(reminderSince !== undefined ? { start_reminder_since: reminderSince } : {}),
      });
      toast({ title: "Cours mis à jour" });
      onClose();
    } catch (err) {
      toastError(toast, err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!course} onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-full overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Paramètres du cours</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <CourseCoverField
            key={course?.id}
            url={coverUrl}
            file={coverFile}
            disabled={saving}
            onChange={(url, file) => { setCoverUrl(url); setCoverFile(file); }}
          />
          <CourseTaglineField value={tagline} onChange={setTagline} disabled={saving} />
          <CourseDurationField value={duration} onChange={setDuration} disabled={saving} />
          <div>
            <Label htmlFor="course-internal-description">Description interne</Label>
            <Textarea
              id="course-internal-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
            <p className="mt-1 text-xs text-muted-foreground">Visible uniquement par l'équipe.</p>
          </div>
          <div>
            <Label>Expertise</Label>
            <Select value={expertise} onValueChange={setExpertise}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_EXPERTISE}>Non renseignée</SelectItem>
                {EXPERTISE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Accès</Label>
            <Select value={access} onValueChange={setAccess}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACCESS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Statut éditorial</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Formation du catalogue liée</Label>
            <Select value={formationConfigId} onValueChange={setFormationConfigId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_FORMATION}>Aucune</SelectItem>
                {formationConfigs.map((f) => (
                  <SelectItem key={f.id} value={f.id}>{f.formation_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/30 px-4 py-3">
            <div className="space-y-1">
              <Label htmlFor="course-featured">Mise en avant</Label>
              <p className="text-xs text-muted-foreground">Afficher ce cours dans la sélection « Aller plus loin » de l’Academy.</p>
            </div>
            <Switch id="course-featured" checked={isFeatured} onCheckedChange={setIsFeatured} />
          </div>
          {access === "gratuit" && (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/30 px-4 py-3">
              <div className="space-y-1">
                <Label htmlFor="course-start-reminder">Rappel de démarrage</Label>
                <p className="text-xs text-muted-foreground">
                  Un seul email, 2 jours après l’inscription, aux inscrit·es qui n’ont ouvert aucune leçon. Ne concerne que les inscriptions créées après l’activation.
                </p>
              </div>
              <Switch id="course-start-reminder" checked={startReminder} onCheckedChange={setStartReminder} />
            </div>
          )}
          {access === "gratuit" && (
            <div>
              <Label htmlFor="course-brevo-list">Liste Brevo</Label>
              <Input
                id="course-brevo-list"
                inputMode="numeric"
                value={brevoListId}
                onChange={(e) => setBrevoListId(e.target.value)}
                placeholder="Vide = aucun envoi"
                disabled={saving}
              />
              <p className="mt-1 text-xs text-muted-foreground">Numéro de la liste Brevo qui reçoit les inscrit·es ayant coché la case newsletter. La case n’est proposée que si ce numéro est renseigné.</p>
            </div>
          )}
          <div>
            <Label htmlFor="course-landing-position">Ordre sur la landing</Label>
            <Input
              id="course-landing-position"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={landingPosition}
              onChange={(e) => setLandingPosition(e.target.value)}
              placeholder="Vide = en fin de liste"
              disabled={saving}
            />
            <p className="mt-1 text-xs text-muted-foreground">Position dans « Commencez gratuitement » (cours gratuits publiés). 1 = en premier.</p>
          </div>
          {course && <CourseIntegrationStatus courseId={course.id} />}
          <Button onClick={handleSave} disabled={saving} className="w-full">
            {saving ? "Enregistrement..." : "Enregistrer"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
