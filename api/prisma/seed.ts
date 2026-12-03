import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

const DAY = 86_400_000;

const categories: Array<[string, string]> = [
  ['Tools & DIY', '🔧'],
  ['Garden', '🌱'],
  ['Cleaning', '🧽'],
  ['Camping & Outdoors', '⛺'],
  ['Events', '🎉'],
  ['Electronics', '📽️'],
  ['Kitchen', '🍲'],
  ['Sewing & Repair', '🧵'],
  ['Kids & Baby', '🧸'],
];

// replacementValue = approx. new price in KES; co2PerLoanKg = rough embodied-carbon estimate per purchase avoided.
// These are illustrative estimates for the demo - see README "Impact methodology".
const items = [
  { name: 'Cordless Drill', brand: 'Bosch', tag: 'SHR-PWR-001', cat: 'Tools & DIY', units: 3, value: 12000, co2: 25, desc: '18V drill/driver with two batteries, charger and a 30-piece bit set.' },
  { name: 'Circular Saw', brand: 'Makita', tag: 'SHR-PWR-002', cat: 'Tools & DIY', units: 1, value: 18000, co2: 30, desc: '1200W saw for timber and board. Safety goggles included. Induction required.' },
  { name: 'Step Ladder (3 m)', brand: 'Werner', tag: 'SHR-DIY-001', cat: 'Tools & DIY', units: 2, value: 9000, co2: 20, desc: 'Aluminium platform ladder - painting, gutters, ceiling fixes.' },
  { name: 'Tile Cutter', brand: 'Rubi', tag: 'SHR-DIY-002', cat: 'Tools & DIY', units: 1, value: 7000, co2: 12, desc: 'Manual 60 cm tile cutter for ceramic and porcelain.' },
  { name: 'Hot Glue Gun', brand: 'Stanley', tag: 'SHR-DIY-003', cat: 'Tools & DIY', units: 3, value: 1500, co2: 3, desc: 'With 20 glue sticks. Great for crafts and quick repairs.' },
  { name: 'Electric Lawn Mower', brand: 'Bosch', tag: 'SHR-GRD-001', cat: 'Garden', units: 1, value: 25000, co2: 45, desc: '32 cm cut, grass box, 10 m extension lead.' },
  { name: 'Hedge Trimmer', brand: 'Black+Decker', tag: 'SHR-GRD-002', cat: 'Garden', units: 1, value: 8000, co2: 15, desc: '500W trimmer with blade guard.' },
  { name: 'Wheelbarrow', brand: null, tag: 'SHR-GRD-003', cat: 'Garden', units: 2, value: 6500, co2: 18, desc: '90 L steel wheelbarrow with pneumatic tyre.' },
  { name: 'Pressure Washer', brand: 'Kärcher', tag: 'SHR-CLN-001', cat: 'Cleaning', units: 1, value: 22000, co2: 40, desc: 'High-demand item: only one unit. Cars, patios, walls.' },
  { name: 'Carpet Cleaner', brand: 'Bissell', tag: 'SHR-CLN-002', cat: 'Cleaning', units: 1, value: 26000, co2: 35, desc: 'Deep-cleans carpets and sofas. Bring your own shampoo.' },
  { name: '4-Person Tent', brand: 'Coleman', tag: 'SHR-OUT-001', cat: 'Camping & Outdoors', units: 2, value: 15000, co2: 25, desc: 'Dome tent, fly sheet and pegs. Sets up in 10 minutes.' },
  { name: 'Sleeping Bag', brand: 'Quechua', tag: 'SHR-OUT-002', cat: 'Camping & Outdoors', units: 4, value: 4500, co2: 8, desc: 'Comfort rating 10°C. Washed after every loan.' },
  { name: 'Projector + Screen', brand: 'Epson', tag: 'SHR-ELC-001', cat: 'Electronics', units: 1, value: 45000, co2: 60, desc: 'Full HD projector, HDMI cable and 100" pull-up screen.' },
  { name: 'PA Speaker with Mic', brand: 'JBL', tag: 'SHR-EVT-001', cat: 'Events', units: 1, value: 30000, co2: 35, desc: 'Battery speaker with wireless microphone - meetings, church, parties.' },
  { name: 'Folding Chairs (set of 10)', brand: null, tag: 'SHR-EVT-002', cat: 'Events', units: 3, value: 12000, co2: 40, desc: 'Plastic folding chairs, 10 per set.' },
  { name: 'Large Sufuria (50 L)', brand: null, tag: 'SHR-KIT-001', cat: 'Kitchen', units: 2, value: 6000, co2: 12, desc: 'Aluminium cooking pot for events and harambees.' },
  { name: 'Stand Mixer', brand: 'Kenwood', tag: 'SHR-KIT-002', cat: 'Kitchen', units: 1, value: 28000, co2: 30, desc: 'For baking at scale - cakes, mandazi dough, bread.' },
  { name: 'Sewing Machine', brand: 'Singer', tag: 'SHR-SEW-001', cat: 'Sewing & Repair', units: 2, value: 20000, co2: 30, desc: 'Electric machine with 24 stitches. Repair, don\'t replace.' },
  { name: 'Baby Car Seat', brand: 'Joie', tag: 'SHR-KID-001', cat: 'Kids & Baby', units: 2, value: 14000, co2: 15, desc: 'Group 0+/1, 0-18 kg. Cleaned and safety-checked between loans.' },
];

async function main() {
  // Wipe everything and reset auto-increment IDs, so the seed can be re-run and IDs stay predictable.
  await prisma.$executeRawUnsafe(
    'TRUNCATE "WaitlistEntry","BorrowRequest","WishlistItem","Booking","Item","Category","Space","User" RESTART IDENTITY CASCADE',
  );

  const password = await bcrypt.hash('Password123!', 10);
  await prisma.user.create({ data: { name: 'Wanjiru Steward', email: 'steward@shiriki.test', password, role: 'STEWARD' } });
  const amina = await prisma.user.create({ data: { name: 'Amina Odhiambo', email: 'amina@shiriki.test', password } });
  const brian = await prisma.user.create({ data: { name: 'Brian Kamau', email: 'brian@shiriki.test', password } });
  const extra = await Promise.all(
    ['Chebet Rono', 'Daudi Mwangi', 'Esther Njeri', 'Farouk Ali'].map((name) =>
      prisma.user.create({ data: { name, email: `${name.split(' ')[0].toLowerCase()}@shiriki.test`, password } }),
    ),
  );

  const catIds = new Map<string, number>();
  for (const [name, icon] of categories) catIds.set(name, (await prisma.category.create({ data: { name, icon } })).id);

  const ids = new Map<string, number>();
  for (const it of items) {
    const row = await prisma.item.create({
      data: {
        name: it.name, brand: it.brand, assetTag: it.tag, description: it.desc,
        categoryId: catIds.get(it.cat), replacementValue: it.value, co2PerLoanKg: it.co2,
        totalUnits: it.units, availableUnits: it.units,
      },
    });
    ids.set(it.tag, row.id);
  }

  const now = Date.now();
  const checkout = async (userId: number, tag: string, approvedDaysAgo: number, dueInDays: number) => {
    await prisma.borrowRequest.create({
      data: {
        userId, itemId: ids.get(tag)!, status: 'APPROVED',
        requestedAt: new Date(now - (approvedDaysAgo + 1) * DAY),
        approvedAt: new Date(now - approvedDaysAgo * DAY), dueDate: new Date(now + dueInDays * DAY),
      },
    });
    await prisma.item.update({ where: { id: ids.get(tag)! }, data: { availableUnits: { decrement: 1 } } });
  };

  // History: past loans that were returned, so the SDG 12 impact numbers are not zero on day one.
  const history: Array<[number, string, number]> = [
    [extra[0].id, 'SHR-PWR-001', 60], [extra[1].id, 'SHR-PWR-001', 45], [amina.id, 'SHR-PWR-001', 30],
    [extra[2].id, 'SHR-OUT-001', 50], [extra[3].id, 'SHR-OUT-001', 20], [brian.id, 'SHR-ELC-001', 40],
    [extra[0].id, 'SHR-EVT-002', 35], [extra[1].id, 'SHR-EVT-002', 15], [amina.id, 'SHR-SEW-001', 25],
    [extra[2].id, 'SHR-GRD-001', 28], [extra[3].id, 'SHR-CLN-001', 22], [brian.id, 'SHR-KIT-001', 12],
    [extra[0].id, 'SHR-DIY-001', 55], [extra[1].id, 'SHR-KID-001', 70],
  ];
  for (const [userId, tag, daysAgo] of history) {
    await prisma.borrowRequest.create({
      data: {
        userId, itemId: ids.get(tag)!, status: 'RETURNED',
        requestedAt: new Date(now - (daysAgo + 1) * DAY), approvedAt: new Date(now - daysAgo * DAY),
        dueDate: new Date(now - (daysAgo - 7) * DAY), returnedAt: new Date(now - (daysAgo - 6) * DAY),
      },
    });
  }

  // Waitlist demo: Brian has the only pressure washer, so Amina sees "Join waitlist".
  await checkout(brian.id, 'SHR-CLN-001', 1, 6);
  // Overdue demo: Amina's ladder is 3 days late.
  await checkout(amina.id, 'SHR-DIY-001', 10, -3);
  // A pending request for the steward's queue.
  await prisma.borrowRequest.create({ data: { userId: brian.id, itemId: ids.get('SHR-ELC-001')! } });

  await prisma.wishlistItem.createMany({
    data: [
      { userId: amina.id, itemId: ids.get('SHR-OUT-001')! },
      { userId: amina.id, itemId: ids.get('SHR-KIT-002')! },
    ],
  });

  await prisma.space.createMany({
    data: [
      { name: 'Repair Café Bench', description: 'Fix it, don\'t bin it: electronics bench with soldering station and multimeter.', capacity: 2 },
      { name: 'Woodwork Shop', description: 'Workbench, vice and clamps. Power tools need a steward induction.', capacity: 4 },
      { name: 'Sewing Studio', description: 'Two machines, overlocker and cutting table for repairs and upcycling.', capacity: 3 },
      { name: 'Community Room', description: 'Meetings, workshops and swap events. Seats 20.', capacity: 20 },
    ],
  });

  console.log(`Seeded ${items.length} items, ${categories.length} categories, 4 spaces, ${3 + extra.length} users.`);
  console.log('Logins (password Password123!): steward@shiriki.test, amina@shiriki.test, brian@shiriki.test');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
