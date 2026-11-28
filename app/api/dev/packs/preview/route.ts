import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rollRarity } from "@/lib/pack-odds";

type Scenario = "normal" | "mythique" | "legendaire" | "chromatique" | "secret" | "rainbow" | "doublons";

const ORB_VALUES: Record<string, number> = {
  COMMUN: 5, RARE: 10, EPIQUE: 25, MYTHIQUE: 50, LEGENDAIRE: 100, CHROMATIQUE: 200, RAINBOW: 500,
};

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { isAdmin: true } });
  if (!user?.isAdmin) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const scenario = (req.nextUrl.searchParams.get("scenario") ?? "normal") as Scenario;

  const allCards = await prisma.card.findMany({ where: { collection: "BLACK_VS_WHITE" } });
  if (allCards.length === 0) return NextResponse.json({ error: "Aucune carte disponible." }, { status: 400 });

  const byRarity: Record<string, typeof allCards> = {};
  for (const c of allCards) {
    if (!byRarity[c.rarity]) byRarity[c.rarity] = [];
    byRarity[c.rarity].push(c);
  }
  const secrets = allCards.filter((c) => c.isSecret);
  const normals = allCards.filter((c) => !c.isSecret);
  const rainbow = allCards.find((c) => c.rarity === "RAINBOW");
  const legendaires = byRarity["LEGENDAIRE"] ?? [];
  const chromatiques = byRarity["CHROMATIQUE"] ?? [];
  const mythiques = byRarity["MYTHIQUE"] ?? [];

  const pick = (arr: typeof allCards) => arr[Math.floor(Math.random() * arr.length)];
  const pickNormal = () => {
    let r = rollRarity();
    while (!byRarity[r] || byRarity[r].length === 0) r = "COMMUN";
    return pick(byRarity[r]);
  };

  let drawn: (typeof allCards[0] & { isNew: boolean })[] = [];

  if (scenario === "mythique") {
    const star = mythiques.length > 0 ? { ...pick(mythiques), isSecret: false } : pickNormal();
    drawn = [
      { ...star, isNew: true },
      ...Array.from({ length: 4 }, () => ({ ...pickNormal(), isNew: true })),
    ];
  } else if (scenario === "legendaire") {
    // Force isSecret: false to test the special legendary reveal (not the WTF announcement)
    const star = legendaires.length > 0 ? { ...pick(legendaires), isSecret: false } : pickNormal();
    drawn = [
      { ...star, isNew: true },
      ...Array.from({ length: 4 }, () => ({ ...pickNormal(), isNew: true })),
    ];
  } else if (scenario === "chromatique") {
    // Force isSecret: false to test the chromatique reveal separately
    const star = chromatiques.length > 0 ? { ...pick(chromatiques), isSecret: false } : pickNormal();
    drawn = [
      { ...star, isNew: true },
      ...Array.from({ length: 4 }, () => ({ ...pickNormal(), isNew: true })),
    ];
  } else if (scenario === "secret") {
    const star = secrets.length > 0 ? pick(secrets) : pickNormal();
    drawn = [
      { ...star, isNew: true },
      ...Array.from({ length: 4 }, () => ({ ...pickNormal(), isNew: true })),
    ];
  } else if (scenario === "rainbow") {
    const star = rainbow ?? (legendaires.length > 0 ? pick(legendaires) : pickNormal());
    drawn = [
      { ...star, isNew: true },
      ...Array.from({ length: 4 }, () => ({ ...pickNormal(), isNew: true })),
    ];
  } else if (scenario === "doublons") {
    // 4 cartes doublons + 1 nouvelle
    drawn = [
      { ...(normals.length > 0 ? pick(normals) : pickNormal()), isNew: true },
      ...Array.from({ length: 4 }, () => ({ ...pickNormal(), isNew: false })),
    ];
  } else {
    // normal
    drawn = Array.from({ length: 5 }, () => ({ ...pickNormal(), isNew: true }));
  }

  const orbsEarned = drawn.reduce((sum, c) => sum + (c.isNew ? 0 : (ORB_VALUES[c.rarity] ?? 5)), 0);

  return NextResponse.json({ cards: drawn, orbsEarned });
}
