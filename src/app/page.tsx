import { ExperienceLoader } from "@/components/ExperienceLoader";
import { Fallback } from "@/components/ui/Fallback";

export default function Page() {
  return (
    <>
      <noscript>
        <style>{"#film{display:none}"}</style>
        <Fallback />
      </noscript>
      <div id="film">
        <ExperienceLoader />
      </div>
    </>
  );
}
