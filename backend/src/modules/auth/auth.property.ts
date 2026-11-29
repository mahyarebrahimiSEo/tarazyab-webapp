import { prisma } from "../../config/prisma.config";

export const authProperty = {
  async findByIdentifier(identifier: string) {
    return prisma.user.findFirst({
      where: {
        OR: [{ phone: identifier }, { username: identifier }],
      },
      include: {
        institute: {
          select: { id: true, name: true, code: true, domain: true, plan: true, isActive: true },
        },
      },
    });
  },

  async findById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        institute: {
          select: { id: true, name: true, code: true, domain: true, plan: true, isActive: true },
        },
      },
    });
  },

  async findByPhone(phone: string) {
    return prisma.user.findUnique({
      where: { phone },
      include: {
        institute: {
          select: { id: true, name: true, code: true, domain: true, plan: true, isActive: true },
        },
      },
    });
  },

  async createSupportTicket(data: {
    ticketId: string;
    userId?: string | null;
    instituteId?: string | null;
    userPhone?: string;
    errorCode?: string;
    note: string;
  }) {
    return prisma.supportTicket.create({ data });
  },
};
