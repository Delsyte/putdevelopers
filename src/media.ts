/** The player's own song. It stays on the phone (IndexedDB) and is never uploaded. */
export interface Song { blob: Blob; name: string; }

export const MAX_SONG_BYTES = 30 * 1024 * 1024;

function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('prisma-slide-media', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('files', mode);
      const request = run(tx.objectStore('files'));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

export const saveSong = (song: Song) => store('readwrite', s => s.put(song, 'song'));
export const loadSong = (): Promise<Song | undefined> => store<Song | undefined>('readonly', s => s.get('song')).catch(() => undefined);
