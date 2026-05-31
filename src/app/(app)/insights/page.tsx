"use client";

import { useState } from "react";
import ClusterList from "./ClusterList";
import EntityBrowser from "./EntityBrowser";

export default function ProjectsPage() {
  const [activeType, setActiveType] = useState<string | null>(null);

  return (
    <main className="p-4 md:p-8">
      <h1 className="text-xl font-semibold mb-6">Insights</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ClusterList />
        <EntityBrowser activeType={activeType} setActiveType={setActiveType} />
      </div>
    </main>
  );
}
