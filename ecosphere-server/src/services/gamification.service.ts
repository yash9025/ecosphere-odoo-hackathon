import { PrismaClient } from '@prisma/client';
import { getIO } from '../sockets/socket';

const prisma = new PrismaClient();

export async function checkBadgeUnlocks(employeeId: string): Promise<void> {
  try {
    const settings = await prisma.settings.findUnique({
      where: { id: 'default' }
    });

    if (!settings || !settings.badgeAutoAward) {
      console.log(`ℹ️ Badge auto-award is disabled or settings not found.`);
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: employeeId }
    });

    if (!user) {
      console.log(`❌ User not found: ${employeeId}`);
      return;
    }

    const completedChallengesCount = await prisma.challengeParticipation.count({
      where: {
        employeeId,
        approvalStatus: 'APPROVED'
      }
    });

    const ownedBadges = await prisma.employeeBadge.findMany({
      where: { employeeId },
      select: { badgeId: true }
    });

    const ownedBadgeIds = new Set(ownedBadges.map(b => b.badgeId));

    const badges = await prisma.badge.findMany();

    for (const badge of badges) {
      if (ownedBadgeIds.has(badge.id)) continue;

      let qualifies = false;
      if (badge.unlockRuleType === 'XP_THRESHOLD') {
        qualifies = user.xp >= badge.unlockRuleValue;
      } else if (badge.unlockRuleType === 'CHALLENGE_COUNT') {
        qualifies = completedChallengesCount >= badge.unlockRuleValue;
      } else if (badge.unlockRuleType === 'CUSTOM') {
        // Custom rules are manually awarded by admins/managers or triggered by specific flows.
        qualifies = false; 
      }

      if (qualifies) {
        await prisma.employeeBadge.create({
          data: {
            employeeId,
            badgeId: badge.id
          }
        });
        console.log(`🏆 Badge unlocked: ${badge.name} for User ${user.name}`);

        // Broadcast to WebSocket user room
        try {
          const io = getIO();
          io.to(`user:${employeeId}`).emit('badge:unlocked', {
            badgeId: badge.id,
            name: badge.name,
            description: badge.description,
            icon: badge.icon
          });
        } catch (err) {
          console.warn('Socket not initialized yet, skipping real-time notification.', err);
        }

        // Create an in-app notification for the user
        await prisma.notification.create({
          data: {
            userId: employeeId,
            type: 'badge',
            message: `Congratulations! You have unlocked the "${badge.name}" badge.`
          }
        });
      }
    }
  } catch (error) {
    console.error('Error in checkBadgeUnlocks:', error);
  }
}

export async function awardXP(employeeId: string, amount: number): Promise<void> {
  try {
    const user = await prisma.user.update({
      where: { id: employeeId },
      data: {
        xp: { increment: amount },
        points: { increment: amount }
      }
    });

    console.log(`⭐ Awarded ${amount} XP to ${user.name}. Total XP: ${user.xp}`);

    // Trigger badge checks
    await checkBadgeUnlocks(employeeId);

    // Emit leaderboard:updated to all sockets and user-specific room
    try {
      const io = getIO();
      io.emit('leaderboard:updated');
      io.to(`user:${employeeId}`).emit('xp:awarded', {
        xp: user.xp,
        points: user.points,
        awardedAmount: amount
      });
    } catch (err) {
      console.warn('Socket broadcast failed:', err);
    }
  } catch (error) {
    console.error('Error in awardXP:', error);
  }
}
