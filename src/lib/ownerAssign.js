import {
  doc, runTransaction, serverTimestamp, deleteField,
} from 'firebase/firestore';

/*
  Firestore layout (inside the "maps" collection):

    maps/{mapId}/plots/{plotName}     plot doc — ownerId, ownerName, ownerPhone, ownerOldPlot
    maps/{mapId}/ownerClaims/{ownerId}  { plotName, ownerName, at }  — one doc per allocated owner

  The claim doc is what makes "one owner, one plot" safe. A client
  transaction can't query, but it can read a doc by id, so the check is:
  "does a claim for this owner exist for a different plot?" If yes, abort.
*/

export async function assignOwnerToPlot(db, mapId, plotName, customer, previousOwnerId = null) {
  const plotRef = doc(db, 'maps', mapId, 'plots', plotName);

  await runTransaction(db, async (tx) => {
    /* ---- reads first ---- */
    let newClaimSnap = null;
    let newClaimRef = null;
    if (customer) {
      newClaimRef = doc(db, 'maps', mapId, 'ownerClaims', String(customer.id));
      newClaimSnap = await tx.get(newClaimRef);
      if (newClaimSnap.exists() && newClaimSnap.data().plotName !== plotName) {
        throw new Error(
          `${customer.name || 'This owner'} is already allocated to plot ${newClaimSnap.data().plotName}.`,
        );
      }
    }

    const hasPrev = previousOwnerId && (!customer || String(customer.id) !== String(previousOwnerId));
    let prevClaimRef = null;
    let prevClaimSnap = null;
    if (hasPrev) {
      prevClaimRef = doc(db, 'maps', mapId, 'ownerClaims', String(previousOwnerId));
      prevClaimSnap = await tx.get(prevClaimRef);
    }

    /* ---- then writes ---- */
    if (prevClaimSnap && prevClaimSnap.exists() && prevClaimSnap.data().plotName === plotName) {
      tx.delete(prevClaimRef);
    }

    if (customer) {
      tx.set(newClaimRef, {
        plotName,
        ownerName: String(customer.name || '').trim(),
        at: serverTimestamp(),
      });
      tx.set(plotRef, {
        ownerId: String(customer.id),
        ownerName: String(customer.name || '').trim(),
        ownerPhone: customer.phone || '',
        ownerOldPlot: customer.oldPlot || '',
      }, { merge: true });
    } else {
      tx.set(plotRef, {
        ownerId: deleteField(),
        ownerName: deleteField(),
        ownerPhone: deleteField(),
        ownerOldPlot: deleteField(),
      }, { merge: true });
    }
  });
}