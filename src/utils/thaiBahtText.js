export function thaiBahtText(amount) {
    const num = Number(amount || 0);
    if (isNaN(num) || num === 0) return 'ศูนย์บาทถ้วน';

    const txtNum = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
    const txtDigit = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

    const convertGroup = (str) => {
        let res = '';
        const len = str.length;
        for (let i = 0; i < len; i++) {
            const n = parseInt(str[i], 10);
            const pos = len - i - 1;
            if (n !== 0) {
                if (pos === 1 && n === 1) res += '';
                else if (pos === 1 && n === 2) res += 'ยี่';
                else if (pos === 0 && n === 1 && len > 1) res += 'เอ็ด';
                else res += txtNum[n];
                res += txtDigit[pos];
            }
        }
        return res;
    };

    const convertInt = (intStr) => {
        if (intStr.length <= 6) return convertGroup(intStr);
        const head = intStr.slice(0, intStr.length - 6);
        const tail = intStr.slice(intStr.length - 6);
        return convertInt(head) + 'ล้าน' + convertGroup(tail);
    };

    const [intPart, decPart] = num.toFixed(2).split('.');
    let result = '';
    if (Number(intPart) > 0) result += convertInt(intPart) + 'บาท';
    if (Number(decPart) === 0) {
        result += 'ถ้วน';
    } else {
        result += convertGroup(decPart) + 'สตางค์';
    }
    return result;
}