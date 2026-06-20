import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding CamEats database...');

  // Admin user
  const adminHash = await bcrypt.hash('admin1234', 12);
  const admin = await prisma.user.upsert({
    where: { phone: '+237690000000' },
    update: {},
    create: {
      phone: '+237690000000',
      name: 'Admin CamEats',
      email: 'admin@cameats.cm',
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });
  console.log('✓ Admin created:', admin.phone);

  // Restaurant owner
  const ownerHash = await bcrypt.hash('resto1234', 12);
  const owner = await prisma.user.upsert({
    where: { phone: '+237677112233' },
    update: {},
    create: {
      phone: '+237677112233',
      name: 'Jean-Paul Mbarga',
      email: 'jeanpaul@restaurant.cm',
      passwordHash: ownerHash,
      role: 'RESTAURANT_OWNER',
    },
  });

  // Restaurant
  const restaurant = await prisma.restaurant.upsert({
    where: { ownerId: owner.id },
    update: {},
    create: {
      ownerId: owner.id,
      name: 'Chez Mama Africa',
      nameFr: 'Chez Mama Africa',
      description: 'Authentic Cameroonian cuisine — Ndolé, Poulet DG, Eru',
      descriptionFr: 'Cuisine camerounaise authentique — Ndolé, Poulet DG, Eru',
      phone: '+237677112233',
      whatsapp: '+237677112233',
      quartier: 'Akwa',
      landmark: 'En face du Marché Central',
      city: 'Douala',
      deliveryFee: 500,
      minOrder: 2000,
      avgDeliveryTime: 35,
      isOpen: true,
      isVerified: true,
      rating: 4.7,
      totalOrders: 142,
      openHours: {
        mon: { open: '08:00', close: '22:00' },
        tue: { open: '08:00', close: '22:00' },
        wed: { open: '08:00', close: '22:00' },
        thu: { open: '08:00', close: '22:00' },
        fri: { open: '08:00', close: '23:00' },
        sat: { open: '09:00', close: '23:00' },
        sun: { open: '10:00', close: '21:00' },
      },
    },
  });
  console.log('✓ Restaurant created:', restaurant.name);

  // Categories
  const catPlats = await prisma.category.upsert({
    where: { id: 'cat-plats' },
    update: {},
    create: { id: 'cat-plats', restaurantId: restaurant.id, name: 'Main Dishes', nameFr: 'Plats principaux', sortOrder: 1 },
  });
  const catBoissons = await prisma.category.upsert({
    where: { id: 'cat-boissons' },
    update: {},
    create: { id: 'cat-boissons', restaurantId: restaurant.id, name: 'Drinks', nameFr: 'Boissons', sortOrder: 2 },
  });
  const catAccompagnements = await prisma.category.upsert({
    where: { id: 'cat-accompagnements' },
    update: {},
    create: { id: 'cat-accompagnements', restaurantId: restaurant.id, name: 'Sides', nameFr: 'Accompagnements', sortOrder: 3 },
  });

  // Menu items (prices in XAF)
  const menuItems = [
    { id: 'item-ndole',     categoryId: catPlats.id,           name: 'Ndolé',              nameFr: 'Ndolé',              price: 2500, isPopular: true,  description: 'Classic Cameroonian dish with bitter leaves, groundnuts, crayfish', descriptionFr: 'Plat traditionnel aux feuilles de ndolé, arachides et crevettes fumées' },
    { id: 'item-dg',        categoryId: catPlats.id,           name: 'Poulet DG',           nameFr: 'Poulet DG',          price: 3500, isPopular: true,  description: 'DG chicken with plantains and vegetables', descriptionFr: 'Poulet sauté aux plantains et légumes' },
    { id: 'item-eru',       categoryId: catPlats.id,           name: 'Eru with Waterfufu',  nameFr: 'Eru avec Waterfufu', price: 2000, isPopular: false, description: 'Traditional Eru soup with waterleaf and crayfish', descriptionFr: 'Soupe d\'eru aux feuilles et crevettes' },
    { id: 'item-koki',      categoryId: catPlats.id,           name: 'Koki',                nameFr: 'Koki',               price: 1500, isPopular: false, description: 'Steamed bean cake', descriptionFr: 'Gâteau de haricots cuit à la vapeur' },
    { id: 'item-kondre',    categoryId: catPlats.id,           name: 'Kondre',              nameFr: 'Kondre',             price: 3000, isPopular: false, description: 'Goat and plantain stew', descriptionFr: 'Ragoût de chèvre aux plantains' },
    { id: 'item-soya',      categoryId: catPlats.id,           name: 'Soya (6 brochettes)', nameFr: 'Soya (6 brochettes)', price: 2000, isPopular: true, description: 'Grilled beef skewers with spices', descriptionFr: 'Brochettes de bœuf grillées aux épices' },
    { id: 'item-fofo',      categoryId: catAccompagnements.id, name: 'Foufou Corn',         nameFr: 'Foufou de maïs',     price: 500,  isPopular: false, description: 'Corn fufu', descriptionFr: 'Fufu de maïs' },
    { id: 'item-plantain',  categoryId: catAccompagnements.id, name: 'Fried Plantain',      nameFr: 'Plantains frits',    price: 800,  isPopular: false, description: 'Fried ripe plantains', descriptionFr: 'Plantains mûrs frits' },
    { id: 'item-33export',  categoryId: catBoissons.id,        name: '33 Export',           nameFr: '33 Export',          price: 700,  isPopular: false, description: 'Cameroonian lager beer', descriptionFr: 'Bière locale camerounaise' },
    { id: 'item-cocacola',  categoryId: catBoissons.id,        name: 'Coca-Cola',           nameFr: 'Coca-Cola',          price: 500,  isPopular: false, description: '33cl bottle', descriptionFr: 'Bouteille 33cl' },
    { id: 'item-eau',       categoryId: catBoissons.id,        name: 'Supermont Water',     nameFr: 'Eau Supermont',      price: 300,  isPopular: false, description: 'Still water 1.5L', descriptionFr: 'Eau plate 1,5L' },
  ];

  for (const item of menuItems) {
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: {},
      create: { ...item, restaurantId: restaurant.id, isAvailable: true, prepTime: 20 },
    });
  }
  console.log(`✓ ${menuItems.length} menu items created`);

  // Second restaurant (Yaoundé)
  const owner2Hash = await bcrypt.hash('resto1234', 12);
  const owner2 = await prisma.user.upsert({
    where: { phone: '+237699445566' },
    update: {},
    create: {
      phone: '+237699445566',
      name: 'Marie-Claire Ngo',
      passwordHash: owner2Hash,
      role: 'RESTAURANT_OWNER',
    },
  });

  const restaurant2 = await prisma.restaurant.upsert({
    where: { ownerId: owner2.id },
    update: {},
    create: {
      ownerId: owner2.id,
      name: 'Fast Bami Yaoundé',
      nameFr: 'Fast Bami Yaoundé',
      description: 'Fast food and local dishes in Bastos',
      descriptionFr: 'Restauration rapide et plats locaux à Bastos',
      phone: '+237699445566',
      quartier: 'Bastos',
      landmark: 'Près de l\'Ambassade de France',
      city: 'Yaoundé',
      deliveryFee: 600,
      minOrder: 1500,
      avgDeliveryTime: 25,
      isOpen: true,
      isVerified: true,
      rating: 4.2,
      totalOrders: 89,
    },
  });

  // Customer
  const customerHash = await bcrypt.hash('client1234', 12);
  await prisma.user.upsert({
    where: { phone: '+237655223344' },
    update: {},
    create: {
      phone: '+237655223344',
      name: 'Paul Kamdem',
      passwordHash: customerHash,
      role: 'CUSTOMER',
      preferredLang: 'fr',
    },
  });

  // Driver
  const driverHash = await bcrypt.hash('driver1234', 12);
  const driverUser = await prisma.user.upsert({
    where: { phone: '+237677889900' },
    update: {},
    create: {
      phone: '+237677889900',
      name: 'Éric Talla',
      passwordHash: driverHash,
      role: 'DRIVER',
    },
  });
  await prisma.driver.upsert({
    where: { userId: driverUser.id },
    update: {},
    create: {
      userId: driverUser.id,
      vehicleType: 'moto',
      licensePlate: 'LT-1234-CE',
      isAvailable: true,
      isVerified: true,
      rating: 4.8,
      totalDeliveries: 203,
    },
  });

  // Promo code
  await prisma.promoCode.upsert({
    where: { code: 'CAMEATS10' },
    update: {},
    create: {
      code: 'CAMEATS10',
      discount: 10,
      isPercent: true,
      minOrder: 3000,
      maxUses: 1000,
      isActive: true,
    },
  });

  console.log('✅ Seed complete!');
  console.log('');
  console.log('Test accounts:');
  console.log('  Customer:  +237655223344 / client1234');
  console.log('  Restaurant: +237677112233 / resto1234');
  console.log('  Driver:    +237677889900 / driver1234');
  console.log('  Admin:     +237690000000 / admin1234');
  console.log('  Promo code: CAMEATS10 (10% off, min 3000 FCFA)');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
