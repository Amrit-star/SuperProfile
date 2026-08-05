import { prisma } from "../src/lib/prisma";

// Dev-only fixture data so the inbox UI has something to render before the
// chat widget (Phase 3) and email channel (Phase 4) exist to create
// conversations organically. Attaches to whichever workspace was created
// first — sign up in the app before running this.
async function main() {
  const workspace = await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } });
  if (!workspace) {
    console.log("No workspace found — sign up in the app first, then re-run the seed.");
    return;
  }

  const contact1 = await prisma.contact.upsert({
    where: { workspaceId_anonId: { workspaceId: workspace.id, anonId: "seed-visitor-1" } },
    update: {},
    create: {
      workspaceId: workspace.id,
      anonId: "seed-visitor-1",
      name: "Priya Sharma",
      email: "priya@example.com",
    },
  });

  const contact2 = await prisma.contact.upsert({
    where: { workspaceId_anonId: { workspaceId: workspace.id, anonId: "seed-visitor-2" } },
    update: {},
    create: {
      workspaceId: workspace.id,
      anonId: "seed-visitor-2",
      email: "rahul.k@example.com",
    },
  });

  const chatConvo = await prisma.conversation.create({
    data: {
      workspaceId: workspace.id,
      channel: "CHAT",
      contactId: contact1.id,
      status: "OPEN",
      messages: {
        create: [
          { senderType: "CONTACT", body: "Hi, I can't log into my account." },
          {
            senderType: "AGENT",
            body: "Hey Priya! Can you tell me the error message you're seeing?",
          },
          {
            senderType: "CONTACT",
            body: "It says 'invalid credentials' but I'm sure my password is right.",
          },
        ],
      },
    },
  });

  const emailConvo = await prisma.conversation.create({
    data: {
      workspaceId: workspace.id,
      channel: "EMAIL",
      subject: "Billing question",
      contactId: contact2.id,
      status: "OPEN",
      messages: {
        create: [{ senderType: "CONTACT", body: "I was charged twice this month, can you check?" }],
      },
    },
  });

  console.log("Seeded workspace:", workspace.name);
  console.log("  chat conversation:", chatConvo.id);
  console.log("  email conversation:", emailConvo.id);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
