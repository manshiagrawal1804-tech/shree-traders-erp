
const ones = [
    "", "One", "Two", "Three", "Four", "Five",
    "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen",
    "Fifteen", "Sixteen", "Seventeen", "Eighteen",
    "Nineteen",
  ];
  
  const tens = [
    "", "", "Twenty", "Thirty", "Forty",
    "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];
  
  function convertBelowThousand(num: number): string {
    let result = "";
  
    if (num >= 100) {
      result += `${ones[Math.floor(num / 100)]} Hundred `;
      num %= 100;
    }
  
    if (num >= 20) {
      result += `${tens[Math.floor(num / 10)]} `;
      num %= 10;
    }
  
    if (num > 0) {
      result += `${ones[num]} `;
    }
  
    return result.trim();
  }
  
  function convertIndianNumber(num: number): string {
    if (num === 0) return "Zero";
  
    const parts: string[] = [];
  
    const crore = Math.floor(num / 10000000);
    num %= 10000000;
  
    const lakh = Math.floor(num / 100000);
    num %= 100000;
  
    const thousand = Math.floor(num / 1000);
    num %= 1000;
  
    if (crore) parts.push(`${convertBelowThousand(crore)} Crore`);
    if (lakh) parts.push(`${convertBelowThousand(lakh)} Lakh`);
    if (thousand) parts.push(`${convertBelowThousand(thousand)} Thousand`);
    if (num) parts.push(convertBelowThousand(num));
  
    return parts.join(" ");
  }
  
  export function amountInWords(amount: number): string {
    const totalPaise = Math.round(amount * 100);
    const rupees = Math.floor(totalPaise / 100);
    const paise = totalPaise % 100;
  
    let result = `${convertIndianNumber(rupees)} Rupees`;
  
    if (paise > 0) {
      result += ` and ${convertIndianNumber(paise)} Paise`;
    }
  
    return `${result} Only`;
  }
  