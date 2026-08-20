import { redirect } from "next/navigation";
import { getCurrentUser } from "@/application/auth";

export default async function Index() {
  redirect((await getCurrentUser()) ? "/conta" : "/login");
}
