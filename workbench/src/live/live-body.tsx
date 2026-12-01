import { Array as Arr, Option, pipe } from "effect";
import { useCallback, useState } from "react";
import { CompaniesBox } from "./companies-box.tsx";
import { CompanyDetail } from "./company-detail.tsx";
import { DayBars } from "./day-bars.tsx";
import type { ReactNode } from "react";
import { ShareBars } from "./share-bars.tsx";
import { TotalRow } from "./total-row.tsx";
import { companies } from "../sample-system.ts";

const FIRST = "[COMPANY 1]";

export function LiveBody(): ReactNode {
  const [chosen, setChosen] = useState(FIRST);
  const handleChoose = useCallback((name: string) => {
    setChosen(name);
  }, []);
  const company = pipe(
    companies,
    Arr.findFirst((found) => found.name === chosen),
  );
  return (
    <div className="flex flex-col gap-6 px-8 py-6">
      <TotalRow />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(24rem,1fr))] gap-6">
        <DayBars />
        <ShareBars />
      </div>
      <CompaniesBox chosen={chosen} onChoose={handleChoose} />
      {Option.isSome(company) && <CompanyDetail company={company.value} />}
    </div>
  );
}
