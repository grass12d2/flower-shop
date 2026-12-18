// Маскирование персональных данных для покупателя (вариант 15).
// Заказ открывается по коду отслеживания без входа в систему, а код могли переслать
// или подсмотреть. Поэтому покупателю отдаются только части телефона, адреса и имени,
// достаточные, чтобы узнать свой заказ. Маскирует сервер: полные данные вообще не
// попадают в ответ API, и их нельзя увидеть во вкладке Network или запросом curl.
// Полные данные получает только сотрудник через маршруты /api/staff/... (с токеном).

const HIDDEN = "***";

// +7 (900) 123-45-67 и 89001234567 → «+7 *** ***-45-67»: видны только последние 4 цифры
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return HIDDEN;
  const tail = `${digits.slice(-4, -2)}-${digits.slice(-2)}`;
  const russian = digits.length === 11 && (digits[0] === "7" || digits[0] === "8");
  return russian ? `+7 *** ***-${tail}` : `*** ***-${tail}`;
}

// «ул. Садовая, д. 5, кв. 12» → «ул. Сад***»: видна не более чем половина строки
// и не более 7 символов, цифры (номер дома, квартиры) всегда скрыты
export function maskAddress(address: string): string {
  const visible = Math.min(7, Math.floor(address.length / 2));
  const head = address.slice(0, visible).replace(/\d/g, "*").replace(/[\s,.;:-]+$/, "");
  return head + HIDDEN;
}

// «Анна Петрова» → «Анна П.»: имя остаётся, фамилия и отчество сокращаются до инициалов
export function maskName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  return [first, ...rest.map((w) => `${w[0]}.`)].join(" ");
}

interface PersonalData {
  customerName: string;
  phone: string;
  address: string;
  comment: string | null;
}

// Представление заказа для покупателя. Комментарий не возвращается вовсе:
// в нём бывают телефоны и имена других людей (домофон, «позвонить Ивану»),
// а для отслеживания заказа он не нужен.
export function toPublicOrder<T extends PersonalData>(order: T): T {
  return {
    ...order,
    customerName: maskName(order.customerName),
    phone: maskPhone(order.phone),
    address: maskAddress(order.address),
    comment: null,
  };
}
