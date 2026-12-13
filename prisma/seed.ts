import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const providers = [
    {
      slug: "orteyo-ocr-dev-mock",
      name: "Orteyo OCR (Development Mock)",
      category: "OCR",
      baseCostCents: 50,
    },
    {
      slug: "orteyo-doc-auth-dev-mock",
      name: "Orteyo Document Authenticity (Development Mock)",
      category: "DOCUMENT",
      baseCostCents: 100,
    },
    {
      slug: "orteyo-liveness-dev-mock",
      name: "Orteyo Biometrics & Liveness (Development Mock)",
      category: "FACE_LIVENESS",
      baseCostCents: 75,
    },
    {
      slug: "orteyo-registry-dev-mock",
      name: "Orteyo Corporate Registry (Development Mock)",
      category: "BUSINESS_REGISTRY",
      baseCostCents: 450,
    },
  ];

  for (const p of providers) {
    await prisma.verificationProvider.upsert({
      where: { slug: p.slug },
      create: p,
      update: p,
    });
  }

  console.log("Seeded verification providers.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
