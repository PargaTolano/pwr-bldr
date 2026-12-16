import { prisma } from "../apps/api/src/db";
import { appendConversionEntries } from "../apps/api/src/modules/programs/service";

try {
  console.log(`Recorded the data conversion for ${await appendConversionEntries()} programs`);
} finally {
  await prisma.$disconnect();
}
