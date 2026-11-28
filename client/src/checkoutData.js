// Fixed lists used by the checkout pages (and the admin payment settings). Kept apart from data.js so they are not part of the first download.
export const PAY = [
  ['COD', 'Cash on delivery', 'Pay when it arrives', ['৳ COD', '11px', 'linear-gradient(135deg,oklch(0.62 0.15 150),oklch(0.5 0.14 155))']],
  ['bKash', 'bKash', 'Instant wallet payment', ['bKash', '12px', 'linear-gradient(135deg,#e2136e,#c10d5d)', '/api/uploads/site/pay-bkash.webp']],
  ['Nagad', 'Nagad', 'Instant wallet payment', ['নগদ', '13px', 'linear-gradient(135deg,#f7941d,#ec1c24)', '/api/uploads/site/pay-nagad.webp']],
  ['Rocket', 'Rocket', 'DBBL mobile banking', ['Rocket', '11px', 'linear-gradient(135deg,#8c3494,#5b1f63)', '/api/uploads/site/pay-rocket.webp']],
  ['Card', 'Card', 'Visa · Mastercard · Amex', ['VISA', '12px', 'linear-gradient(135deg,#1a1f71,#2b4bb5)']],
  ['Bank', 'Bank transfer', 'Corporate orders', ['BANK', '11px', 'linear-gradient(135deg,#16213f,#0b1631)', '/api/uploads/site/pay-bank.webp']]
];
export const PAY_HERO = {
  bKash: 'linear-gradient(135deg,oklch(0.62 0.22 350),oklch(0.5 0.2 355))', Nagad: 'linear-gradient(135deg,oklch(0.7 0.19 45),oklch(0.58 0.21 30))',
  Rocket: 'linear-gradient(135deg,oklch(0.55 0.2 310),oklch(0.42 0.18 300))', Card: 'linear-gradient(135deg,oklch(0.55 0.15 245),#0b1631)'
};
export const PAY_LABEL = { COD: 'Cash on delivery', Bank: 'Bank transfer' };

/** The 64 districts of Bangladesh, A to Z, for the checkout Location list. */
export const DISTRICTS = ['Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura', 'Brahmanbaria', 'Chandpur', 'Chapainawabganj', 'Chattogram', 'Chuadanga', "Cox's Bazar", 'Cumilla', 'Dhaka', 'Dinajpur', 'Faridpur', 'Feni', 'Gaibandha', 'Gazipur', 'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore', 'Jhalokati', 'Jhenaidah', 'Joypurhat', 'Khagrachhari', 'Khulna', 'Kishoreganj', 'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat', 'Madaripur', 'Magura', 'Manikganj', 'Meherpur', 'Moulvibazar', 'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj', 'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna', 'Panchagarh', 'Patuakhali', 'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati', 'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur', 'Sirajganj', 'Sunamganj', 'Sylhet', 'Tangail', 'Thakurgaon'];

/** The logo of a shipping partner (cut from the footer strip, shipped in client/public/brand), or '' when a partner has none. */
export const PARTNER_LOGOS = { redx: '/brand/ship-redx.webp', 'sa-paribahan': '/brand/ship-sa-paribahan.webp', steadfast: '/brand/ship-steadfast.webp', sundarban: '/brand/ship-sundarban.webp' };
export const partnerLogo = id => PARTNER_LOGOS[id] || '';

/** Thanas of Dhaka city, offered as suggestions in the checkout Thana box (other districts are typed in). */
export const DHAKA_THANAS = ['Adabor', 'Badda', 'Banani', 'Bangshal', 'Bhatara', 'Cantonment', 'Chawkbazar', 'Dakshinkhan', 'Darus Salam', 'Demra', 'Dhanmondi', 'Gendaria', 'Gulshan', 'Hazaribagh', 'Jatrabari', 'Kadamtali', 'Kafrul', 'Kalabagan', 'Kamrangirchar', 'Khilgaon', 'Khilkhet', 'Kotwali', 'Lalbagh', 'Mirpur', 'Mohammadpur', 'Motijheel', 'Mugda', 'New Market', 'Pallabi', 'Paltan', 'Ramna', 'Rampura', 'Sabujbagh', 'Shah Ali', 'Shahbag', 'Shahjahanpur', 'Sher-e-Bangla Nagar', 'Shyampur', 'Sutrapur', 'Tejgaon', 'Turag', 'Uttara East', 'Uttara West', 'Uttar Khan', 'Vashantek', 'Wari'];
