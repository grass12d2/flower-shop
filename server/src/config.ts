// Настройки читаются из переменных окружения (файл .env), а не пишутся в коде:
// секреты не попадают в репозиторий, а одна и та же сборка работает
// и на компьютере разработчика, и в Docker.
import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Не задана переменная окружения ${name} (см. .env.example)`);
  return value;
}

export const config = {
  databaseUrl: required("DATABASE_URL"),
  staffToken: required("STAFF_TOKEN"),
  port: Number(process.env.PORT ?? 3000),
};

if (config.staffToken.length < 16) {
  throw new Error("STAFF_TOKEN слишком короткий: нужно не менее 16 символов");
}
