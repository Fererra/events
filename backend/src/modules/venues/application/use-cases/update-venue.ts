import type { IUnitOfWork } from '../../../../shared/application/unit-of-work.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import {
  VenueAddressAlreadyTakenError,
  VenueCapacityBelowAllocatedTicketsError,
} from '../../domain/errors.js';
import type { IVenueRepository } from '../../domain/venue-repository.js';
import type { IVenueEventsChecker } from '../ports/venue-events-checker.js';
import { toVenueDto, type VenueDto } from '../venue-dto.js';

export interface UpdateVenueCommand {
  id: string;
  name?: string;
  address?: string;
  capacity?: number;
}

/**
 * Command: updates an existing venue, preserving unique address, positive capacity
 * and — when capacity shrinks — the "sum of ticket limits ≤ capacity" invariant of
 * its scheduled events (BUG-05, ES-15 ↔ ES-21).
 */
export class UpdateVenueUseCase {
  constructor(
    private readonly venues: IVenueRepository,
    private readonly events: IVenueEventsChecker,
    private readonly uow: IUnitOfWork,
  ) {}

  async execute(cmd: UpdateVenueCommand): Promise<VenueDto> {
    return this.uow.run(async () => {
      const venue = await this.venues.findById(cmd.id);
      if (!venue) throw new NotFoundError('Venue', cmd.id);

      const previousNormalized = venue.normalizedAddress;
      const previousCapacity = venue.capacity;
      venue.update({
        ...(cmd.name !== undefined && { name: cmd.name }),
        ...(cmd.address !== undefined && { address: cmd.address }),
        ...(cmd.capacity !== undefined && { capacity: cmd.capacity }),
      });

      if (venue.normalizedAddress !== previousNormalized) {
        const existing = await this.venues.findByNormalizedAddress(venue.normalizedAddress);
        if (existing && existing.id !== venue.id) throw new VenueAddressAlreadyTakenError();
      }

      if (venue.capacity < previousCapacity) {
        const allocated = await this.events.maxAllocatedTickets(venue.id);
        if (venue.capacity < allocated)
          throw new VenueCapacityBelowAllocatedTicketsError(allocated);
      }

      await this.venues.save(venue);
      return toVenueDto(venue);
    });
  }
}
