import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/_libs/auth";

const Gate = async () => {
  const user = await getCurrentUser();
  redirect(user ? "/notes" : "/login");
};

export default function Home() {
  return (
    <Suspense>
      <Gate />
    </Suspense>
  );
}
