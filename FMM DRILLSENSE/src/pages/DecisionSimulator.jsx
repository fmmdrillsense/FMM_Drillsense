import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import { shouldAbstain } from "@/lib/decisionRecord";

function Step({ title, description, children }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}

export default function DecisionSimulator() {
  const [observation, setObservation] = useState("");
  const [evidence, setEvidence] = useState("");
  const [decision, setDecision] = useState("");
  const [saved, setSaved] = useState(false);
  const abstention = shouldAbstain({ requiredInputs: ["observation", "evidence"], values: { observation, evidence } });

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title="Decision Simulator"
        description="Observe, interpret and compare options, then record the human decision and outcome. This is decision support, not autonomous control."
      />

      <Tabs defaultValue="observe">
        <TabsList>
          <TabsTrigger value="observe">1. Observe</TabsTrigger>
          <TabsTrigger value="interpret">2. Interpret</TabsTrigger>
          <TabsTrigger value="compare">3. Compare</TabsTrigger>
          <TabsTrigger value="learn">4. Learn</TabsTrigger>
        </TabsList>

        <TabsContent value="observe">
          <Step title="Observation and evidence" description="Record measured facts first. Interpretations and options come later.">
            <div className="space-y-2">
              <Label htmlFor="sim-observation">Observation</Label>
              <Textarea id="sim-observation" rows={4} value={observation} onChange={(e) => setObservation(e.target.value)} placeholder="What changed, when, and in which operating context?" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sim-evidence">Evidence</Label>
              <Textarea id="sim-evidence" rows={4} value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="Source IDs, timestamps, units, data-quality limitations" />
            </div>
            <div
              role="status"
              className={abstention.abstain ? "flex items-start gap-2 rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-sm text-warning" : "flex items-start gap-2 rounded-md border border-success/30 bg-success/5 px-3 py-2 text-sm text-success"}
            >
              {abstention.abstain ? <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />}
              <span>{abstention.abstain ? `Needs evidence: ${abstention.reasons.join(", ")}` : "Observation and evidence recorded"}</span>
            </div>
          </Step>
        </TabsContent>

        <TabsContent value="interpret">
          <Step title="Interpretation" description="Keep hypotheses separate from what was measured.">
            <p className="text-sm text-gray-700">Separate the observation from hypotheses. Record alternatives and contradictory evidence before proposing an action.</p>
          </Step>
        </TabsContent>

        <TabsContent value="compare">
          <Step title="Options and proposed decision" description="A proposal is saved for human review; it is not an approved decision.">
            <div className="space-y-2">
              <Label htmlFor="sim-decision">Option comparison</Label>
              <Textarea id="sim-decision" rows={6} value={decision} onChange={(e) => setDecision(e.target.value)} placeholder="Compare feasible options, constraints, trade-offs, and expected consequences" />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled={abstention.abstain || !decision} onClick={() => setSaved(true)}>Record proposed decision</Button>
              {saved && <span className="rounded-md border border-border bg-secondary px-2 py-1 text-xs font-medium text-foreground">Proposed · awaiting human review</span>}
              {abstention.abstain && <span className="text-xs text-muted-foreground">Complete the Observe step first.</span>}
            </div>
          </Step>
        </TabsContent>

        <TabsContent value="learn">
          <Step title="Outcome and learning" description="Close the loop after execution.">
            <p className="text-sm text-gray-700">After execution, record the intervention, observed outcome, NPT or cost impact, attribution confidence, and whether the prediction was correct. Do not feed unverified outcomes back into training.</p>
          </Step>
        </TabsContent>
      </Tabs>
    </div>
  );
}
