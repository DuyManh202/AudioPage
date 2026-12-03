// Danh sách đầy đủ 63 Tỉnh / Thành phố Việt Nam (ưu tiên miền Bắc & miền Trung lên nhóm gợi ý nhanh)
export const QUICK_NORTH_CENTRAL_PROVINCES = [
  'Vĩnh Phúc',
  'Hà Nội',
  'Phú Thọ',
  'Hải Phòng',
  'Hải Dương',
  'Quảng Ninh',
  'Bắc Ninh',
  'Bắc Giang',
  'Hưng Yên',
  'Thái Bình',
  'Nam Định',
  'Hà Nam',
  'Ninh Bình',
  'Thái Nguyên',
  'Tuyên Quang',
  'Lào Cai',
  'Yên Bái',
  'Hòa Bình',
  'Sơn La',
  'Lạng Sơn',
  'Thanh Hóa',
  'Nghệ An',
  'Hà Tĩnh'
]

export const ALL_VIETNAM_PROVINCES = [
  'Hà Nội',
  'Vĩnh Phúc',
  'Phú Thọ',
  'Hải Phòng',
  'Hải Dương',
  'Quảng Ninh',
  'Bắc Ninh',
  'Bắc Giang',
  'Hưng Yên',
  'Thái Bình',
  'Nam Định',
  'Hà Nam',
  'Ninh Bình',
  'Thái Nguyên',
  'Tuyên Quang',
  'Hà Giang',
  'Cao Bằng',
  'Bắc Kạn',
  'Lạng Sơn',
  'Lào Cai',
  'Yên Bái',
  'Hòa Bình',
  'Sơn La',
  'Điện Biên',
  'Lai Châu',
  'Thanh Hóa',
  'Nghệ An',
  'Hà Tĩnh',
  'Quảng Bình',
  'Quảng Trị',
  'Thừa Thiên Huế',
  'Đà Nẵng',
  'Quảng Nam',
  'Quảng Ngãi',
  'Bình Định',
  'Phú Yên',
  'Khánh Hòa',
  'Ninh Thuận',
  'Bình Thuận',
  'Kon Tum',
  'Gia Lai',
  'Đắk Lắk',
  'Đắk Nông',
  'Lâm Đồng',
  'TP. Hồ Chí Minh',
  'Bình Dương',
  'Đồng Nai',
  'Bà Rịa - Vũng Tàu',
  'Bình Phước',
  'Tây Ninh',
  'Long An',
  'Tiền Giang',
  'Bến Tre',
  'Trà Vinh',
  'Vĩnh Long',
  'Đồng Tháp',
  'An Giang',
  'Kiên Giang',
  'Cần Thơ',
  'Hậu Giang',
  'Sóc Trăng',
  'Bạc Liêu',
  'Cà Mau'
]

export function normalizeProvinceQuery(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\b(tinh|tp|thanh pho)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
