import {
  PrismaClient,
  MaterialCategory,
  StockType,
  OrderChannel,
  OrderStatus,
  UserRole,
} from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  console.log("Seeding database Mini-ERP Hampers (Blackpink Mobile-First)...");

  // 1. Default Accounts (1 Owner + 2 Packer berdurasi 7 hari untuk testing lokal)
  const ownerSaved = await prisma.user.upsert({
    where: { username: "owner" },
    update: { full_name: "Owner PeekaBoox", role: UserRole.OWNER, is_active: true, is_flagged: false },
    create: {
      username: "owner",
      password_hash: hashPassword("owner123"),
      full_name: "Owner PeekaBoox",
      role: UserRole.OWNER,
      is_active: true,
    },
  });

  const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const packers = [
    {
      username: "packer1",
      password_hash: hashPassword("packer123"),
      full_name: "Sinta (Packer 1)",
      role: UserRole.PACKER,
      is_active: true,
      created_by: ownerSaved.id,
      expires_at: sevenDaysFromNow,
    },
    {
      username: "packer2",
      password_hash: hashPassword("packer123"),
      full_name: "Rani (Packer 2)",
      role: UserRole.PACKER,
      is_active: true,
      created_by: ownerSaved.id,
      expires_at: sevenDaysFromNow,
    },
  ];

  const userMap: Record<string, { id: string; full_name: string }> = {
    [ownerSaved.username]: { id: ownerSaved.id, full_name: ownerSaved.full_name },
  };
  for (const u of packers) {
    const saved = await prisma.user.upsert({
      where: { username: u.username },
      update: {
        full_name: u.full_name,
        role: u.role,
        is_active: true,
        created_by: u.created_by,
        expires_at: u.expires_at,
        is_flagged: false,
        flag_reason: null,
      },
      create: u,
    });
    userMap[u.username] = { id: saved.id, full_name: saved.full_name };
  }

  // 2. App Settings
  const defaultSettings = [
    { key: "store_name", value: "PeekaBoox" },
    { key: "whatsapp_admin", value: "6281234567890" },
    { key: "outer_box_fee", value: "3000" },
    { key: "shopee_fee_percent", value: "8" },
    { key: "reinvest_profit_percent", value: "70" },
  ];

  for (const s of defaultSettings) {
    await prisma.appSetting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    });
  }

  const daysFromNow = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
  };

  // 3. Master Barang (raw_materials)
  const materialsData = [
    {
      sku_code: "PKG-BOX-PINK",
      name: "Box Hampers Die-Cut Soft Pink",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 5500,
      current_stock: 48,
      min_stock_alert: 15,
      expired_date: null,
      notes: "Ukuran 22x22x8 cm",
    },
    {
      sku_code: "PKG-SHREDDED-PINK",
      name: "Shredded Paper Soft Pink",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.BULK,
      unit: "gram",
      cost_price: 80,
      current_stock: 1500,
      min_stock_alert: 400,
      expired_date: null,
      notes: "Estimasi 25-30 gram per box",
    },
    {
      sku_code: "PKG-AIR-PILLOW",
      name: "Air Column Bag / Air Pillow",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 650,
      current_stock: 85,
      min_stock_alert: 25,
      expired_date: null,
      notes: "Wajib 1 pcs di dalam tiap paket",
    },
    {
      sku_code: "PKG-BUBBLE-DALAM",
      name: "Bubble Wrap Dalam",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.BULK,
      unit: "meter",
      cost_price: 1500,
      current_stock: 42,
      min_stock_alert: 10,
      expired_date: null,
      notes: "Pelindung isi di dalam box",
    },
    {
      sku_code: "PKG-BUBBLE-LUAR",
      name: "Bubble Wrap Luar",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.BULK,
      unit: "meter",
      cost_price: 1500,
      current_stock: 60,
      min_stock_alert: 15,
      expired_date: null,
      notes: "1.0m tanpa kardus luar, 0.3m dengan kardus luar",
    },
    {
      sku_code: "PKG-KARDUS-LUAR",
      name: "Kardus Pelapis Luar",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 2200,
      current_stock: 30,
      min_stock_alert: 10,
      expired_date: null,
      notes: "Add-on +Rp3.000",
    },
    {
      sku_code: "PKG-WISH-CARD",
      name: "Wish Card Ivory Premium",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 700,
      current_stock: 110,
      min_stock_alert: 25,
      expired_date: null,
      notes: "Kartu ucapan Blackpink theme",
    },
    {
      sku_code: "PKG-PITA-SATIN",
      name: "Pita Satin Pink 2cm",
      category: MaterialCategory.PACKAGING,
      stock_type: StockType.BULK,
      unit: "meter",
      cost_price: 600,
      current_stock: 35,
      min_stock_alert: 8,
      expired_date: null,
      notes: "0.8m per box",
    },
    {
      sku_code: "ISI-LED-KAWAT",
      name: "Lampu LED Kawat Warm White",
      category: MaterialCategory.ISI_HAMPERS,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 4200,
      current_stock: 12,
      min_stock_alert: 15,
      expired_date: null,
      notes: "Sudah termasuk baterai kancing",
    },
    {
      sku_code: "ISI-CERMIN-POCKET",
      name: "Cermin Pocket Pastel",
      category: MaterialCategory.ISI_HAMPERS,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 6500,
      current_stock: 28,
      min_stock_alert: 10,
      expired_date: null,
      notes: "Varian warna pastel random",
    },
    {
      sku_code: "ISI-POCKY-STR",
      name: "Pocky Strawberry 45g",
      category: MaterialCategory.ISI_HAMPERS,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 7800,
      current_stock: 24,
      min_stock_alert: 10,
      expired_date: daysFromNow(14),
      notes: "FEFO — prioritaskan keluar lebih dulu",
    },
    {
      sku_code: "ISI-SILVERQUEEN",
      name: "Silverqueen Chunky Bar 95g",
      category: MaterialCategory.ISI_HAMPERS,
      stock_type: StockType.FIXED,
      unit: "pcs",
      cost_price: 18500,
      current_stock: 20,
      min_stock_alert: 8,
      expired_date: daysFromNow(120),
      notes: "Simpan di suhu sejuk",
    },
    {
      sku_code: "POOL-STIKER-RND",
      name: "Pool Stiker Aesthetic Random",
      category: MaterialCategory.ISI_HAMPERS,
      stock_type: StockType.POOL,
      unit: "pcs",
      cost_price: 1200,
      current_stock: 95,
      min_stock_alert: 20,
      expired_date: null,
      notes: "Pool acak tema cute / coquette",
    },
    {
      sku_code: "POOL-PERMEN-RND",
      name: "Pool Permen Import Random",
      category: MaterialCategory.ISI_HAMPERS,
      stock_type: StockType.POOL,
      unit: "pcs",
      cost_price: 900,
      current_stock: 140,
      min_stock_alert: 30,
      expired_date: daysFromNow(65),
      notes: "Pool permen campuran rasa buah",
    },
    {
      sku_code: "OPS-LAKBAN-FRAGILE",
      name: "Lakban Fragile Pink",
      category: MaterialCategory.CONSUMABLE_OPERASIONAL,
      stock_type: StockType.BULK,
      unit: "meter",
      cost_price: 150,
      current_stock: 180,
      min_stock_alert: 40,
      expired_date: null,
      notes: "Consumable pengemasan",
    },
    {
      sku_code: "OPS-LEM-TEMBAK",
      name: "Isi Lem Tembak",
      category: MaterialCategory.CONSUMABLE_OPERASIONAL,
      stock_type: StockType.BULK,
      unit: "batang",
      cost_price: 1000,
      current_stock: 40,
      min_stock_alert: 10,
      expired_date: null,
      notes: "Perekat dekorasi pita",
    },
  ];

  const matRecords: Record<string, { id: string; sku_code: string; name: string; unit: string }> = {};
  for (const m of materialsData) {
    const saved = await prisma.rawMaterial.upsert({
      where: { sku_code: m.sku_code },
      update: {},
      create: m,
    });
    matRecords[m.sku_code] = {
      id: saved.id,
      sku_code: saved.sku_code,
      name: saved.name,
      unit: saved.unit,
    };
  }

  // 4. Aset Kerja (capex_assets)
  const capexData = [
    {
      asset_code: "CPX-GLUE-01",
      name: "Alat Lem Tembak Heavy Duty 60W",
      quantity: 2,
      purchase_price: 85000,
      condition: "Baik",
      notes: "Meja packing 1 & 2",
    },
    {
      asset_code: "CPX-PUMP-01",
      name: "Mesin Pompa Air Column / Pillow",
      quantity: 1,
      purchase_price: 450000,
      condition: "Baik",
      notes: "Kompresor mini pengisi air pillow",
    },
    {
      asset_code: "CPX-PRN-01",
      name: "Printer Stiker Termal USB 58mm & A6",
      quantity: 1,
      purchase_price: 620000,
      condition: "Baik",
      notes: "Cetak resi internal & wish card",
    },
  ];

  for (const c of capexData) {
    await prisma.capexAsset.upsert({
      where: { asset_code: c.asset_code },
      update: {},
      create: c,
    });
  }

  // 5. 2 Edisi Hampers Siap Pakai
  const edBirthday = await prisma.edition.upsert({
    where: { slug: "birthday-pink" },
    update: {},
    create: {
      slug: "birthday-pink",
      name: "Edisi Birthday Pink",
      description:
        "Hampers ulang tahun bernuansa soft pink dengan Cermin Pocket, Lampu LED aesthetic, Pocky Strawberry, Stiker, dan Wish Card.",
      selling_price: 79000,
      is_active: true,
    },
  });

  const birthdayRecipe = [
    { sku: "PKG-BOX-PINK", qty: 1 },
    { sku: "PKG-SHREDDED-PINK", qty: 25 },
    { sku: "PKG-AIR-PILLOW", qty: 1 },
    { sku: "ISI-LED-KAWAT", qty: 1 },
    { sku: "ISI-CERMIN-POCKET", qty: 1 },
    { sku: "ISI-POCKY-STR", qty: 1 },
    { sku: "PKG-BUBBLE-DALAM", qty: 0.2 },
    { sku: "PKG-WISH-CARD", qty: 1 },
    { sku: "PKG-PITA-SATIN", qty: 0.8 },
    { sku: "POOL-STIKER-RND", qty: 1 },
  ];

  for (const item of birthdayRecipe) {
    await prisma.editionItem.upsert({
      where: {
        edition_id_raw_material_id: {
          edition_id: edBirthday.id,
          raw_material_id: matRecords[item.sku].id,
        },
      },
      update: { qty_needed: item.qty },
      create: {
        edition_id: edBirthday.id,
        raw_material_id: matRecords[item.sku].id,
        qty_needed: item.qty,
      },
    });
  }

  const edSweetChoco = await prisma.edition.upsert({
    where: { slug: "sweet-chocolate" },
    update: {},
    create: {
      slug: "sweet-chocolate",
      name: "Edisi Sweet Chocolate",
      description:
        "Paket hadiah manis berisi Silverqueen Chunky, Pocky Strawberry, Pool Permen Import, Lampu LED, dan kartu ucapan eksklusif.",
      selling_price: 99000,
      is_active: true,
    },
  });

  const sweetChocoRecipe = [
    { sku: "PKG-BOX-PINK", qty: 1 },
    { sku: "PKG-SHREDDED-PINK", qty: 30 },
    { sku: "PKG-AIR-PILLOW", qty: 1 },
    { sku: "ISI-LED-KAWAT", qty: 1 },
    { sku: "ISI-SILVERQUEEN", qty: 1 },
    { sku: "ISI-POCKY-STR", qty: 1 },
    { sku: "POOL-PERMEN-RND", qty: 3 },
    { sku: "PKG-BUBBLE-DALAM", qty: 0.2 },
    { sku: "PKG-WISH-CARD", qty: 1 },
    { sku: "PKG-PITA-SATIN", qty: 0.8 },
  ];

  for (const item of sweetChocoRecipe) {
    await prisma.editionItem.upsert({
      where: {
        edition_id_raw_material_id: {
          edition_id: edSweetChoco.id,
          raw_material_id: matRecords[item.sku].id,
        },
      },
      update: { qty_needed: item.qty },
      create: {
        edition_id: edSweetChoco.id,
        raw_material_id: matRecords[item.sku].id,
        qty_needed: item.qty,
      },
    });
  }

  // 6. 3 Contoh Pesanan Aktif (NEED_ASSEMBLY) + 1 Contoh Riwayat Selesai Packing
  const existingOrders = await prisma.order.count();
  if (existingOrders === 0) {
    await prisma.order.createMany({
      data: [
        {
          order_number: "SHP-261211-001",
          channel: OrderChannel.SHOPEE,
          status: OrderStatus.NEED_ASSEMBLY,
          edition_id: edBirthday.id,
          edition_name_snapshot: edBirthday.name,
          quantity: 1,
          use_outer_box: true,
          outer_box_fee: 3000,
          unit_price: 79000,
          total_price: 82000,
          hpp_snapshot: 28980,
          sender_name: "Nadia Putri",
          recipient_name: "Clarissa Wijaya",
          recipient_phone: "081298765432",
          shipping_address: "Jl. Kemang Raya No. 45, Jakarta Selatan",
          courier: "SPX Express",
          tracking_number: "SPXID0698123456",
          wish_card_text:
            "Happy Birthday Clarissa! Semoga panjang umur, sehat selalu, dan makin sukses di tahun ini!",
          buyer_notes: "Tolong pita diikat rapi ya kak, pakai kardus pelapis luar",
          special_note: "WAJIB tes lampu LED nyala terang + ikat pita satin simpul kupu-kupu!",
          stock_deducted: true,
          assembled_at: new Date(),
        },
        {
          order_number: "WA-261211-002",
          channel: OrderChannel.WHATSAPP_WEB,
          status: OrderStatus.NEED_ASSEMBLY,
          edition_id: edSweetChoco.id,
          edition_name_snapshot: edSweetChoco.name,
          quantity: 1,
          use_outer_box: false,
          outer_box_fee: 0,
          unit_price: 99000,
          total_price: 99000,
          hpp_snapshot: 42550,
          sender_name: "Raka Pratama",
          recipient_name: "Dinda Kirana",
          recipient_phone: "085711223344",
          shipping_address: "Jl. Dago Pakar Barat No. 12, Bandung",
          courier: "J&T Express",
          tracking_number: "JP8821904412",
          wish_card_text:
            "Happy Anniversary ke-2 ya sayang! Terima kasih selalu ada untukku.",
          buyer_notes: "Packing bubble wrap tebal ya min",
          stock_deducted: true,
          assembled_at: new Date(),
        },
        {
          order_number: "MNL-261211-003",
          channel: OrderChannel.MANUAL,
          status: OrderStatus.NEED_ASSEMBLY,
          edition_id: edBirthday.id,
          edition_name_snapshot: edBirthday.name,
          quantity: 2,
          use_outer_box: true,
          outer_box_fee: 6000,
          unit_price: 79000,
          total_price: 164000,
          hpp_snapshot: 57960,
          sender_name: "Bila",
          recipient_name: "Tasya",
          recipient_phone: "081355667788",
          shipping_address: "Perum Graha Famili Blok C-8, Surabaya",
          courier: "JNE Reguler",
          tracking_number: "JNE0088112233",
          wish_card_text: "Congrats on your graduation, Tasya! So proud of you!",
          buyer_notes: "Kirim sore hari",
          stock_deducted: true,
          assembled_at: new Date(),
        },
      ],
    });

    const packedOrder = await prisma.order.create({
      data: {
        order_number: "SHP-261210-004",
        channel: OrderChannel.SHOPEE,
        status: OrderStatus.READY_TO_SHIP,
        edition_id: edBirthday.id,
        edition_name_snapshot: edBirthday.name,
        quantity: 1,
        use_outer_box: false,
        outer_box_fee: 0,
        unit_price: 79000,
        total_price: 79000,
        hpp_snapshot: 27830,
        sender_name: "Fanny",
        recipient_name: "Maya",
        recipient_phone: "082144556677",
        shipping_address: "Jl. Sudirman Kav 22, Jakarta Pusat",
        courier: "SiCepat REG",
        tracking_number: "004218890123",
        wish_card_text: "Semangat terus kerjanya ya Maya!",
        stock_deducted: true,
        assembled_at: daysFromNow(-1),
        packed_at: new Date(),
        packed_by_id: userMap.packer1.id,
        packed_by_name: userMap.packer1.full_name,
      },
    });

    await prisma.stockOutLog.create({
      data: {
        order_id: packedOrder.id,
        order_number: packedOrder.order_number,
        edition_name_snapshot: packedOrder.edition_name_snapshot,
        quantity: 1,
        use_outer_box: false,
        packed_by_id: userMap.packer1.id,
        packed_by_name: userMap.packer1.full_name,
        packed_at: new Date(),
        items: {
          create: [
            ...birthdayRecipe.map((r) => ({
              raw_material_id: matRecords[r.sku].id,
              sku_code: matRecords[r.sku].sku_code,
              material_name: matRecords[r.sku].name,
              unit: matRecords[r.sku].unit,
              qty_out: r.qty,
            })),
            {
              raw_material_id: matRecords["PKG-BUBBLE-LUAR"].id,
              sku_code: "PKG-BUBBLE-LUAR",
              material_name: matRecords["PKG-BUBBLE-LUAR"].name,
              unit: "meter",
              qty_out: 1.0,
            },
          ],
        },
      },
    });
  }

  // 7. Sample Operational Expenses
  const existingExpenses = await prisma.operationalExpense.count();
  if (existingExpenses === 0) {
    await prisma.operationalExpense.createMany({
      data: [
        {
          title: "Kertas Stiker Termal 100x150mm (1 Roll)",
          category: "PACKING_SUPPLIES",
          amount: 28000,
          expense_date: daysFromNow(-2),
          notes: "Untuk cetak resi internal A6",
        },
        {
          title: "Biaya Admin & Layanan Shopee",
          category: "MARKETPLACE_FEE",
          amount: 14500,
          expense_date: daysFromNow(-1),
          notes: "Potongan marketplace",
        },
      ],
    });
  }

  console.log("Seed selesai! Login Owner: owner/owner123 | Packer: packer1/packer123 & packer2/packer123");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
