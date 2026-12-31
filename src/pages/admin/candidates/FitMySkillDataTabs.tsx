// src/pages/admin/candidates/FitMySkillDataTabs.tsx
// Candidates → FitMySkill Data: registered candidates, and the leads from the
// fitmyskill.com landing pages (CTO-435). Website leads have no candidate account, so
// they get their own list. The tab is in the URL: ?tab=website.
import React from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FitMySkillDataPage from "./FitMySkillDataPage";
import { WebsiteLeadsTab } from "./WebsiteLeadsTab";

const FitMySkillDataTabs: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "website" ? "website" : "candidates";

  // Each tab has its own filters, so a switch starts with a clean URL.
  const choose = (value: string) =>
    setParams(value === "website" ? { tab: "website" } : {});

  return (
    <div className="space-y-6">
      <Tabs value={tab} onValueChange={choose}>
        <TabsList aria-label="Which leads to show">
          <TabsTrigger value="candidates">Candidates</TabsTrigger>
          <TabsTrigger value="website">Website leads</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "website" ? <WebsiteLeadsTab /> : <FitMySkillDataPage />}
    </div>
  );
};

export default FitMySkillDataTabs;
