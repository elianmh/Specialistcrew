"use server"

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function createProject(userId: string, title: string) {
  const project = await prisma.project.create({
    data: {
      title,
      userId,
      tasks: {
        create: [
          { title: "Discovery Call" },
          { title: "UX/UI Design" },
          { title: "Development Phase" },
          { title: "QA & Launch" }
        ]
      }
    }
  })
  revalidatePath('/admin')
  return project
}

export async function toggleTask(taskId: string, completed: boolean) {
  await prisma.task.update({
    where: { id: taskId },
    data: { completed }
  })
  revalidatePath('/admin')
  revalidatePath('/portal')
}
