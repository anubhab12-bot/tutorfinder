export const INDIA_STATES_CITIES: Record<string, string[]> = {
  'West Bengal': ['Kolkata', 'Howrah', 'Siliguri', 'Durgapur', 'Asansol', 'Salt Lake', 'New Town'],
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Navi Mumbai'],
  'Karnataka': ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
  'Delhi': ['New Delhi', 'South Delhi', 'North Delhi', 'Dwarka', 'Rohini'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli'],
  'Telangana': ['Hyderabad', 'Secunderabad', 'Warangal'],
  'Uttar Pradesh': ['Noida', 'Lucknow', 'Ghaziabad', 'Kanpur', 'Varanasi', 'Prayagraj'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot'],
  'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota'],
  'Haryana': ['Gurugram', 'Faridabad', 'Panchkula', 'Chandigarh'],
  'Kerala': ['Kochi', 'Thiruvananthapuram', 'Kozhikode'],
  'Bihar': ['Patna', 'Gaya', 'Muzaffarpur'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela'],
  'Assam': ['Guwahati', 'Silchar', 'Dibrugarh'],
  'Punjab': ['Ludhiana', 'Amritsar', 'Mohali', 'Jalandhar'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Gwalior', 'Jabalpur'],
  'Jharkhand': ['Ranchi', 'Jamshedpur', 'Dhanbad'],
};

export const INDIA_STATES = Object.keys(INDIA_STATES_CITIES).sort();
