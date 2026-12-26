/** Tên do máy hoặc sàn bán hàng tự đặt — không nói gì về nội dung ảnh. */
const MACHINE_NAME =
    /^(screen ?shot|screenshot|ảnh chụp|anh chup|img|image|photo|dsc|pxl|untitled|zalo|fb)\b|^(img|dsc|pxl)?[\s\d.x-]+$|^o1cn|!!/iu;

/**
 * Gợi ý mô tả ảnh (alt) từ tên file. Trả '' khi tên vô nghĩa để người nhập tự viết — từng có
 * 28 ảnh lên trang với alt kiểu "Screenshot From 2026-07-14 11-20-11".
 */
export function altFromFileName(fileName: string): string {
    const name = fileName
        .replace(/\.\w+$/, '')
        .normalize('NFC')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    return MACHINE_NAME.test(name) ? '' : name;
}
