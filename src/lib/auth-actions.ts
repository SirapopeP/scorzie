'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from './prisma';

export async function loginUser(userId: string, pin?: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  
  if (!user) {
    throw new Error("User not found");
  }
  
  if (user.role === 'PARENT') {
    if (user.pin && user.pin !== pin) {
      throw new Error("Invalid PIN");
    }
  }

  const cookieStore = await cookies();
  cookieStore.set('userId', user.id, { path: '/' });
  cookieStore.set('userRole', user.role, { path: '/' });

  if (user.role === 'PARENT') {
    redirect('/parent');
  } else {
    redirect('/child');
  }
}

export async function logoutUser() {
  const cookieStore = await cookies();
  cookieStore.delete('userId');
  cookieStore.delete('userRole');
  redirect('/');
}

export async function getSession() {
  const cookieStore = await cookies();
  const userId = cookieStore.get('userId')?.value;
  const userRole = cookieStore.get('userRole')?.value as 'PARENT' | 'CHILD' | undefined;
  
  if (!userId) return null;
  
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return user;
}
