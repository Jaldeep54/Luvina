/** Products, prices and offers. The page, the bag and the server all read this one file. */
const photo = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=700&q=80`;

export const STORE = {
  freeShippingFrom: 1499,
  shippingFee: 79, // CHECK BEFORE LAUNCH: delivery charge below the free-shipping amount
  upiDiscount: 100,
  maxItems: 20,
};
export const SIZES = ['XS', 'S', 'M', 'L', 'XL'];

export const PRODUCTS = [
  {
    id: 'p1',
    name: 'Seamless Wire-Free Bra',
    category: 'Innerwear',
    badge: 'Bestseller',
    note: 'Second-skin modal blend, zero lines under kurtas & tees.',
    price: 999,
    pairText: 'or ₹1,699 for 2',
    img: photo('1583846783214-7229a91b20ed'),
  },
  {
    id: 'p2',
    name: 'High-Waist Sculpting Brief',
    category: 'Shapewear',
    badge: 'Wire-free',
    note: 'Quiet smoothing with anti-roll silicone waistband.',
    price: 899,
    pairText: 'or ₹1,699 for 2',
    img: photo('1506126613408-eca07ce68773'),
  },
  {
    id: 'p3',
    name: 'Buttery Stretch Yoga Set',
    category: 'Athleisure',
    badge: 'Squat-proof',
    note: '4-way breathable stretch made for studio & summer heat.',
    price: 1899,
    pairText: 'Free shipping eligible',
    img: photo('1518611012118-696072aa579a'),
  },
  {
    id: 'p4',
    name: 'Lace-Trim Satin Camisole Set',
    category: 'Innerwear',
    badge: 'New arrival',
    note: 'Cool, fluid drape for effortless lounge & sleep.',
    price: 1499,
    pairText: 'or ₹2,199 with a bra',
    img: photo('1515372039744-b8f02a3ae446'),
  },
];

/** These apply by themselves when the right pieces are in the bag. */
export const OFFERS = [
  { id: 'combo-1', name: 'Everyday Comfort Duo', items: ['p1', 'p1'], price: 1699 },
  { id: 'combo-2', name: 'Sculpt & Move Combo', items: ['p2', 'p3'], price: 1999 },
  { id: 'combo-3', name: 'Sleep & Lounge Pair', items: ['p4', 'p1'], price: 2199 },
  { id: 'brief-pair', name: 'Sculpting Brief Pair', items: ['p2', 'p2'], price: 1699 },
];

export const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export const productById = (id) => PRODUCTS.find((p) => p.id === id);
export const fullPrice = (offer) => offer.items.reduce((sum, id) => sum + productById(id).price, 0);
