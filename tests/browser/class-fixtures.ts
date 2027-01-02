export const attempts = {
  classes: 0,
  generations: [] as { classId: string }[],
};
Object.assign(window, { attempts });
export const getClasses = async () => {
  if (location.search === "?closing") {
    const response = await fetch("/fixture/closure");
    return {
      success: true,
      data: [{ id: "course", name: "핀플레이 수업", programType: "metaverse", status: await response.text() }],
    };
  }
  return attempts.classes
    ? { success: false, message: "offline" }
    : {
        success: true,
        data:
          location.search === "?seed" ? [{ id: "course", name: "테스트" }] : [],
      };
};
export const updateClassStatus = async (id: string, status: string) => {
  const response = await fetch("/fixture/closure", {
    method: "POST", body: JSON.stringify({ id, status }),
  });
  return response.json();
};
export const deleteClass = async () => { throw new Error("Unexpected delete"); };
export const CreateUserModal = () => null;
function submittedClass(id: string, data: FormData) {
  const submittedProgram = data.get("metaverseProgram");
  Object.assign(window, { submittedProgram });
  return {
    ...Object.fromEntries(data),
    id,
    status: "setting",
    metaverseProgram:
      typeof submittedProgram === "string"
        ? JSON.parse(submittedProgram)
        : null,
  };
}
export const createClass = async (data: FormData) => {
  return {
    data: submittedClass("class-" + ++attempts.classes, data),
    message: "created",
  };
};
export const updateClass = async (id: string, data: FormData) => ({
  data: submittedClass(id, data),
  message: "updated",
});
export const getClientsAndManagers = async () => ({
  clients: [{ id: "client", name: "고객사" }],
  managers: [{ id: "manager", clientId: "client", name: "담당자" }],
});
export const getStocks = async () => [
  {
    id: "stock",
    name: "테스트종목",
    marketCountryCode: "KR",
    industrySector: "IT",
  },
];
export const generateGameData = async (params: { classId: string }) => {
  attempts.generations.push(params);
  if (attempts.generations.length === 1) throw Error("응답 연결 끊김");
  return { success: true };
};
export { generateQRToken } from "./qr-token";

const seedWrites = {
  news: [] as { day: number }[],
  prices: [] as { day: number }[],
};
Object.assign(window, { seedWrites });
export const createNews = async (article: { day: number }) => {
  seedWrites.news.push(article);
  return article;
};
export const createStockPrice = async (price: { day: number }) => {
  seedWrites.prices.push(price);
};
