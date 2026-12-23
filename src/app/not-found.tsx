import { PageHero, Button } from "@/components/ui";

export default function NotFound() {
  return (
    <PageHero
      title="That page isn't here."
      lead="The address may have changed, or it was typed slightly wrong."
      config={{ form: "busBroken", tone: "light", ridge: { scale: 0.85, turn: 0.5, tilt: 0.2 } }}
    >
      <Button href="/">Go to the home page</Button>
    </PageHero>
  );
}
