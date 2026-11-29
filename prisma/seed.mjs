import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

async function main() {
  const demoEmail = "demo@example.com";
  const passwordHash = await bcrypt.hash("Demo@12345", 12);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      name: "Demo Sales Rep",
      passwordHash,
      role: "ADMIN",
    },
    create: {
      email: demoEmail,
      name: "Demo Sales Rep",
      passwordHash,
      role: "ADMIN",
    },
  });

  // Reset demo user's CRM records so re-running `npm run seed` stays clean and idempotent.
  await prisma.task.deleteMany({ where: { assigneeId: user.id } });
  await prisma.deal.deleteMany({ where: { ownerId: user.id } });
  await prisma.contact.deleteMany({ where: { ownerId: user.id } });

  const contactsData = [
    {
      firstName: "Aarav",
      lastName: "Mehta",
      email: "aarav.mehta@finscale.in",
      phone: "+91 98201 44120",
      company: "FinScale Technologies",
      jobTitle: "VP of Operations",
      status: "CUSTOMER",
      notes: "Signed annual platform plan. Interested in Q1 team expansion.",
    },
    {
      firstName: "Priya",
      lastName: "Nair",
      email: "priya.nair@kaverilogistics.in",
      phone: "+91 98450 22918",
      company: "Kaveri Logistics",
      jobTitle: "Head of Procurement",
      status: "ACTIVE",
      notes: "Evaluating multi-warehouse CRM rollout.",
    },
    {
      firstName: "Rohan",
      lastName: "Kapoor",
      email: "rohan@vanguardretail.co.in",
      phone: "+91 98111 77345",
      company: "Vanguard Retail",
      jobTitle: "Chief Revenue Officer",
      status: "ACTIVE",
      notes: "Requested custom onboarding timeline.",
    },
    {
      firstName: "Ananya",
      lastName: "Deshmukh",
      email: "ananya@vervecloud.io",
      phone: "+91 97654 88102",
      company: "VerveCloud",
      jobTitle: "Director of Partnerships",
      status: "CUSTOMER",
      notes: "Live customer on Growth tier.",
    },
    {
      firstName: "Vikram",
      lastName: "Joshi",
      email: "vikram.joshi@indusmed.in",
      phone: "+91 98220 31567",
      company: "IndusMed Diagnostics",
      jobTitle: "IT Director",
      status: "LEAD",
      notes: "Inbound demo request from website.",
    },
    {
      firstName: "Sneha",
      lastName: "Reddy",
      email: "sneha@deccanfoods.com",
      phone: "+91 99001 65432",
      company: "Deccan Foods",
      jobTitle: "Sales Lead",
      status: "ACTIVE",
      notes: "Needs 25 rep seats across Hyderabad and Bengaluru.",
    },
    {
      firstName: "Kabir",
      lastName: "Malhotra",
      email: "kabir@northstaredtech.in",
      phone: "+91 98712 40981",
      company: "NorthStar EdTech",
      jobTitle: "Co-Founder",
      status: "LEAD",
      notes: "Met at SaaS Founders meetup.",
    },
    {
      firstName: "Meera",
      lastName: "Iyer",
      email: "meera.iyer@zenithinfra.in",
      phone: "+91 98400 91234",
      company: "Zenith Infra",
      jobTitle: "Commercial Manager",
      status: "ACTIVE",
      notes: "Security review in progress.",
    },
    {
      firstName: "Siddharth",
      lastName: "Bose",
      email: "siddharth@bengalbio.in",
      phone: "+91 98301 55210",
      company: "Bengal BioLabs",
      jobTitle: "Operations Lead",
      status: "INACTIVE",
      notes: "Paused evaluation until next fiscal year.",
    },
    {
      firstName: "Neha",
      lastName: "Sharma",
      email: "neha@orbitpay.in",
      phone: "+91 98104 66789",
      company: "OrbitPay",
      jobTitle: "Head of Growth",
      status: "CUSTOMER",
      notes: "Champion for enterprise renewal.",
    },
    {
      firstName: "Arjun",
      lastName: "Kulkarni",
      email: "arjun@sahyadriconsulting.in",
      phone: "+91 97640 11223",
      company: "Sahyadri Consulting",
      jobTitle: "Managing Partner",
      status: "LEAD",
      notes: "Looking to migrate from spreadsheets.",
    },
    {
      firstName: "Divya",
      lastName: "Menon",
      email: "divya@malabarlabs.in",
      phone: "+91 98950 77889",
      company: "Malabar Analytics",
      jobTitle: "Product Operations",
      status: "ACTIVE",
      notes: "Requested pricing sheet in INR.",
    },
  ];

  const contacts = [];
  for (const item of contactsData) {
    const created = await prisma.contact.create({
      data: {
        ownerId: user.id,
        ...item,
      },
    });
    contacts.push(created);
  }

  const dealsData = [
    {
      title: "Sahyadri Consulting Starter Setup",
      valueCents: 180000 * 100,
      stage: "LEAD",
      status: "OPEN",
      contactId: contacts[10].id,
      expectedCloseDate: daysFromNow(24),
      closedAt: null,
    },
    {
      title: "IndusMed Diagnostics CRM Pilot",
      valueCents: 320000 * 100,
      stage: "LEAD",
      status: "OPEN",
      contactId: contacts[4].id,
      expectedCloseDate: daysFromNow(28),
      closedAt: null,
    },
    {
      title: "Deccan Foods Regional Team Rollout",
      valueCents: 450000 * 100,
      stage: "QUALIFIED",
      status: "OPEN",
      contactId: contacts[5].id,
      expectedCloseDate: daysFromNow(18),
      closedAt: null,
    },
    {
      title: "Malabar Analytics Annual Seat Pack",
      valueCents: 275000 * 100,
      stage: "QUALIFIED",
      status: "OPEN",
      contactId: contacts[11].id,
      expectedCloseDate: daysFromNow(15),
      closedAt: null,
    },
    {
      title: "Kaveri Logistics Multi-Hub License",
      valueCents: 850000 * 100,
      stage: "PROPOSAL",
      status: "OPEN",
      contactId: contacts[1].id,
      expectedCloseDate: daysFromNow(10),
      closedAt: null,
    },
    {
      title: "Vanguard Retail Omnichannel CRM",
      valueCents: 1200000 * 100,
      stage: "NEGOTIATION",
      status: "OPEN",
      contactId: contacts[2].id,
      expectedCloseDate: daysFromNow(5),
      closedAt: null,
    },
    {
      title: "FinScale Enterprise Expansion",
      valueCents: 950000 * 100,
      stage: "WON",
      status: "WON",
      contactId: contacts[0].id,
      expectedCloseDate: daysFromNow(-6),
      closedAt: daysFromNow(-5),
    },
    {
      title: "OrbitPay Growth Workspace",
      valueCents: 640000 * 100,
      stage: "WON",
      status: "WON",
      contactId: contacts[9].id,
      expectedCloseDate: daysFromNow(-12),
      closedAt: daysFromNow(-10),
    },
    {
      title: "Bengal BioLabs Legacy Migration",
      valueCents: 240000 * 100,
      stage: "LOST",
      status: "LOST",
      contactId: contacts[8].id,
      expectedCloseDate: daysFromNow(-8),
      closedAt: daysFromNow(-7),
    },
  ];

  const deals = [];
  for (const item of dealsData) {
    const created = await prisma.deal.create({
      data: {
        ownerId: user.id,
        currency: "INR",
        ...item,
      },
    });
    deals.push(created);
  }

  const tasksData = [
    {
      title: "Send revised MSA redlines to Vanguard Retail",
      description: "Legal approved the SLA addendum; share final PDF.",
      dueAt: daysFromNow(-3),
      status: "TODO",
      priority: "HIGH",
      contactId: contacts[2].id,
      dealId: deals[5].id,
      completedAt: null,
    },
    {
      title: "Follow up on Kaveri Logistics security questionnaire",
      description: "Confirm SOC2 summary attachment was received by Priya.",
      dueAt: daysFromNow(-1),
      status: "IN_PROGRESS",
      priority: "HIGH",
      contactId: contacts[1].id,
      dealId: deals[4].id,
      completedAt: null,
    },
    {
      title: "Prepare INR pricing breakdown for Deccan Foods",
      description: "25 rep seats + onboarding workshop.",
      dueAt: daysFromNow(2),
      status: "TODO",
      priority: "MEDIUM",
      contactId: contacts[5].id,
      dealId: deals[2].id,
      completedAt: null,
    },
    {
      title: "Schedule technical discovery call with IndusMed",
      description: "Walk through contact import and role permissions.",
      dueAt: daysFromNow(4),
      status: "TODO",
      priority: "MEDIUM",
      contactId: contacts[4].id,
      dealId: deals[1].id,
      completedAt: null,
    },
    {
      title: "Check in with Malabar Analytics on pilot metrics",
      description: "Review weekly active usage before proposal.",
      dueAt: daysFromNow(6),
      status: "IN_PROGRESS",
      priority: "LOW",
      contactId: contacts[11].id,
      dealId: deals[3].id,
      completedAt: null,
    },
    {
      title: "Complete FinScale onboarding kickoff",
      description: "Shared admin credentials and initial workspace checklist.",
      dueAt: daysFromNow(-7),
      status: "DONE",
      priority: "HIGH",
      contactId: contacts[0].id,
      dealId: deals[6].id,
      completedAt: daysFromNow(-6),
    },
    {
      title: "Archive OrbitPay Q3 renewal invoice",
      description: "Payment confirmed by finance.",
      dueAt: daysFromNow(-10),
      status: "DONE",
      priority: "LOW",
      contactId: contacts[9].id,
      dealId: deals[7].id,
      completedAt: daysFromNow(-9),
    },
  ];

  for (const item of tasksData) {
    await prisma.task.create({
      data: {
        assigneeId: user.id,
        ...item,
      },
    });
  }

  console.log(
    `Seeded demo account (${demoEmail}) with ${contacts.length} contacts, ${deals.length} deals, and ${tasksData.length} tasks.`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
