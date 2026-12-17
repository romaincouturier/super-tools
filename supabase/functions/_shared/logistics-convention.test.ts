import { describe, expect, it } from "vitest";
import { isConventionTask, withoutConventionTasks } from "./logistics-convention.ts";
import { fetchLogisticsReminders } from "./daily-data-fetchers.ts";

const items = [
  { label: "Générer la convention" },
  { label: "Envoyer la convention de formation au client" },
  { label: "Convention signée reçue" },
  { label: "Salle réservée" },
];

describe("tâches convention de la liste logistique", () => {
  it("reconnaît génération, envoi et signature, sans toucher aux autres tâches", () => {
    expect(items.map((i) => isConventionTask(i.label))).toEqual([true, true, true, false]);
    expect(isConventionTask("CONVENTION à relancer")).toBe(true);
    expect(isConventionTask(null)).toBe(false);
  });

  it("les retire seulement pour une formation exclue du BPF et de l'audit", () => {
    expect(withoutConventionTasks(items, true).map((i) => i.label)).toEqual(["Salle réservée"]);
    expect(withoutConventionTasks(items, false)).toHaveLength(4);
    expect(withoutConventionTasks(items, null)).toHaveLength(4);
  });
});

function fakeSupabase(tables: Record<string, unknown[]>) {
  return {
    from(table: string) {
      const chain: any = {
        select: () => chain, eq: () => chain, not: () => chain, in: () => chain, is: () => chain,
        then: (resolve: (v: unknown) => void) => resolve({ data: tables[table] ?? [], error: null }),
      };
      return chain;
    },
  } as any;
}

describe("rappels logistiques", () => {
  const row = (id: string, entity_id: string, label: string, entity_type = "training") =>
    ({ id, entity_type, entity_id, label, due_date: "2026-12-10", notify_days_before: 7 });

  it("n'émet plus les tâches convention d'une formation exclue", async () => {
    const supabase = fakeSupabase({
      logistics_checklist_items: [
        row("a", "exclue", "Envoyer la convention de formation au client"),
        row("b", "exclue", "Salle réservée"),
        row("c", "normale", "Envoyer la convention de formation au client"),
        row("d", "mission1", "Convention de partenariat", "mission"),
      ],
      trainings: [
        { id: "exclue", training_name: "Exclue", assigned_to: null, start_date: null, end_date: null, excluded_from_bpf_and_audit: true },
        { id: "normale", training_name: "Normale", assigned_to: null, start_date: null, end_date: null, excluded_from_bpf_and_audit: false },
      ],
      missions: [{ id: "mission1", title: "Mission", assigned_to: null, start_date: null }],
    });
    const reminders = await fetchLogisticsReminders(supabase, "2026-12-14");
    expect(reminders.map((r) => r.id).sort()).toEqual(["b", "c", "d"]);
  });
});
