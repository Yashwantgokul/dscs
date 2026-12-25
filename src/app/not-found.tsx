import { PageHero, Button } from "@/components/ui";

export default function NotFound() {
  return (
    <PageHero
      title="That page isn't here."
      lead="The address may have changed, or it was typed slightly wrong."
      config={{ form: "hacker", tone: "dark", flow: 0.35, ridge: { scale: 0.96 } }}
    >
      <Button href="/">Go to the home page</Button>
    </PageHero>
  );
}
