/// Variante A — AddressOwner Zustands-NFT (lebende / veränderbare Nutzdaten).
///
/// Leitplanken:
/// - Eigenes Package: ImageNFT + messaging/Move-Kern bleiben unverändert.
/// - Nur aktueller Object-Owner kann `&mut` übergeben → Update/Burn.
/// - Historie = Events (kein unbegrenzter on-chain Vektor).
/// - Ein Aufruf: ui-Chunk ≤ 16000 B (Pure-Arg). Gespeichert bis 200000 B via `append_ui`.
/// - note ≤ 512 B.
module state_nft::state_nft {
    use 0x2::event;
    use 0x2::object::{Self, ID, UID};
    use 0x2::transfer;
    use 0x2::tx_context::{Self, TxContext};
    use std::vector;

    const E_KIND_TOO_LONG: u64 = 1;
    const E_NAME_TOO_LONG: u64 = 2;
    const E_UI_TOO_LONG: u64 = 3;
    const E_NOTE_TOO_LONG: u64 = 4;

    const MAX_KIND: u64 = 64;
    const MAX_NAME: u64 = 128;
    /// Ein Pure-Argument. Die Chain lehnt ≥ 16384 B ab.
    const MAX_UI_CHUNK: u64 = 16000;
    /// Objekt-Inhalt, nicht ein Aufruf. Unter dem 250-KB-Objektlimit.
    const MAX_UI_STORED: u64 = 200000;
    const MAX_NOTE: u64 = 512;

    /// Owned (`AddressOwner`). `store` erlaubt Wallet-/SDK-Transfer ohne Extra-Entry.
    struct StateNft has key, store {
        id: UID,
        /// App-Kennung, z. B. `b"ledger"`, `b"stamp"`, `b"game"`.
        kind: vector<u8>,
        name: vector<u8>,
        /// Optional HTML/SVG für Lab-Preview (sandbox lesen).
        ui_bytes: vector<u8>,
        state_value: u64,
        status_code: u8,
        note: vector<u8>,
        /// Monotoner Zähler; +1 bei jedem State-/UI-Update.
        version: u64,
    }

    struct StateNftMinted has copy, drop {
        id: ID,
        by: address,
        kind: vector<u8>,
        state_value: u64,
        status_code: u8,
    }

    struct StateNftUpdated has copy, drop {
        id: ID,
        by: address,
        version: u64,
        state_value: u64,
        status_code: u8,
    }

    struct StateNftUiUpdated has copy, drop {
        id: ID,
        by: address,
        version: u64,
        ui_len: u64,
    }

    struct StateNftBurned has copy, drop {
        id: ID,
        by: address,
        version: u64,
    }

    fun assert_caps(kind: &vector<u8>, name: &vector<u8>, ui_bytes: &vector<u8>, note: &vector<u8>) {
        assert!(vector::length(kind) <= MAX_KIND, E_KIND_TOO_LONG);
        assert!(vector::length(name) <= MAX_NAME, E_NAME_TOO_LONG);
        assert!(vector::length(ui_bytes) <= MAX_UI_CHUNK, E_UI_TOO_LONG);
        assert!(vector::length(note) <= MAX_NOTE, E_NOTE_TOO_LONG);
    }

    /// Mint an Sender (AddressOwner). `version` startet bei 0.
    public entry fun mint(
        kind: vector<u8>,
        name: vector<u8>,
        ui_bytes: vector<u8>,
        state_value: u64,
        status_code: u8,
        note: vector<u8>,
        ctx: &mut TxContext,
    ) {
        assert_caps(&kind, &name, &ui_bytes, &note);
        let by = tx_context::sender(ctx);
        let nft = StateNft {
            id: object::new(ctx),
            kind,
            name,
            ui_bytes,
            state_value,
            status_code,
            note,
            version: 0,
        };
        let id = object::id(&nft);
        event::emit(StateNftMinted {
            id,
            by,
            kind: nft.kind,
            state_value: nft.state_value,
            status_code: nft.status_code,
        });
        transfer::public_transfer(nft, by);
    }

    /// Owner-only via Object-Ownership (`&mut` nur mit Owned-Input).
    public entry fun update_state(
        nft: &mut StateNft,
        state_value: u64,
        status_code: u8,
        note: vector<u8>,
        ctx: &mut TxContext,
    ) {
        assert!(vector::length(&note) <= MAX_NOTE, E_NOTE_TOO_LONG);
        nft.state_value = state_value;
        nft.status_code = status_code;
        nft.note = note;
        nft.version = nft.version + 1;
        event::emit(StateNftUpdated {
            id: object::id(nft),
            by: tx_context::sender(ctx),
            version: nft.version,
            state_value: nft.state_value,
            status_code: nft.status_code,
        });
    }

    /// Optional UI-Refresh (HTML/SVG); bump `version`.
    public entry fun update_ui(
        nft: &mut StateNft,
        ui_bytes: vector<u8>,
        ctx: &mut TxContext,
    ) {
        assert!(vector::length(&ui_bytes) <= MAX_UI_CHUNK, E_UI_TOO_LONG);
        let ui_len = vector::length(&ui_bytes);
        nft.ui_bytes = ui_bytes;
        nft.version = nft.version + 1;
        event::emit(StateNftUiUpdated {
            id: object::id(nft),
            by: tx_context::sender(ctx),
            version: nft.version,
            ui_len,
        });
    }

    /// Hängt einen Chunk an `ui_bytes`. Erstes Stück kommt über `mint` oder `update_ui` (ersetzt).
    public entry fun append_ui(
        nft: &mut StateNft,
        chunk: vector<u8>,
        ctx: &mut TxContext,
    ) {
        let chunk_len = vector::length(&chunk);
        assert!(chunk_len <= MAX_UI_CHUNK, E_UI_TOO_LONG);
        assert!(vector::length(&nft.ui_bytes) + chunk_len <= MAX_UI_STORED, E_UI_TOO_LONG);
        vector::append(&mut nft.ui_bytes, chunk);
        nft.version = nft.version + 1;
        event::emit(StateNftUiUpdated {
            id: object::id(nft),
            by: tx_context::sender(ctx),
            version: nft.version,
            ui_len: vector::length(&nft.ui_bytes),
        });
    }

    /// Owner-only: Objekt zerstören (Rebate-Pfad später in UI).
    public entry fun burn(nft: StateNft, ctx: &mut TxContext) {
        let StateNft {
            id,
            kind: _,
            name: _,
            ui_bytes: _,
            state_value: _,
            status_code: _,
            note: _,
            version,
        } = nft;
        let oid = object::uid_to_inner(&id);
        event::emit(StateNftBurned {
            id: oid,
            by: tx_context::sender(ctx),
            version,
        });
        object::delete(id);
    }

    public fun id(nft: &StateNft): ID { object::id(nft) }
    public fun kind(nft: &StateNft): &vector<u8> { &nft.kind }
    public fun name(nft: &StateNft): &vector<u8> { &nft.name }
    public fun ui_bytes(nft: &StateNft): &vector<u8> { &nft.ui_bytes }
    public fun state_value(nft: &StateNft): u64 { nft.state_value }
    public fun status_code(nft: &StateNft): u8 { nft.status_code }
    public fun note(nft: &StateNft): &vector<u8> { &nft.note }
    public fun version(nft: &StateNft): u64 { nft.version }

    public fun max_ui(): u64 { MAX_UI_CHUNK }
    public fun max_ui_stored(): u64 { MAX_UI_STORED }
    public fun max_note(): u64 { MAX_NOTE }

    // ─── Tests (Variante A) ───────────────────────────────────────────

    #[test_only]
    use 0x2::test_scenario as ts;

    #[test]
    fun test_mint_update_version_and_burn() {
        let owner = @0xA;
        let scenario = ts::begin(owner);

        ts::next_tx(&mut scenario, owner);
        {
            mint(
                b"ledger",
                b"Scheckheft Demo",
                b"<svg></svg>",
                0,
                1,
                b"ok",
                ts::ctx(&mut scenario),
            );
        };

        ts::next_tx(&mut scenario, owner);
        {
            let nft = ts::take_from_sender<StateNft>(&scenario);
            assert!(version(&nft) == 0, 0);
            assert!(state_value(&nft) == 0, 1);
            assert!(status_code(&nft) == 1, 2);
            update_state(&mut nft, 42, 2, b"km=12000", ts::ctx(&mut scenario));
            assert!(version(&nft) == 1, 3);
            assert!(state_value(&nft) == 42, 4);
            assert!(status_code(&nft) == 2, 5);
            assert!(*note(&nft) == b"km=12000", 6);
            update_ui(&mut nft, b"<html>v2</html>", ts::ctx(&mut scenario));
            assert!(version(&nft) == 2, 7);
            assert!(*ui_bytes(&nft) == b"<html>v2</html>", 8);
            ts::return_to_sender(&scenario, nft);
        };

        ts::next_tx(&mut scenario, owner);
        {
            let nft = ts::take_from_sender<StateNft>(&scenario);
            burn(nft, ts::ctx(&mut scenario));
        };

        ts::end(scenario);
    }

    #[test]
    fun test_new_owner_can_update_after_transfer() {
        let a = @0xA;
        let b = @0xB;
        let scenario = ts::begin(a);

        ts::next_tx(&mut scenario, a);
        {
            mint(b"game", b"Score", b"", 1, 0, b"", ts::ctx(&mut scenario));
        };

        ts::next_tx(&mut scenario, a);
        {
            let nft = ts::take_from_sender<StateNft>(&scenario);
            transfer::public_transfer(nft, b);
        };

        ts::next_tx(&mut scenario, b);
        {
            let nft = ts::take_from_sender<StateNft>(&scenario);
            update_state(&mut nft, 99, 3, b"level-2", ts::ctx(&mut scenario));
            assert!(version(&nft) == 1, 0);
            assert!(state_value(&nft) == 99, 1);
            ts::return_to_sender(&scenario, nft);
        };

        // Vorheriger Owner hat das Objekt nicht mehr.
        ts::next_tx(&mut scenario, a);
        {
            assert!(!ts::has_most_recent_for_sender<StateNft>(&scenario), 2);
        };

        ts::end(scenario);
    }

    #[test]
    #[expected_failure(abort_code = E_NOTE_TOO_LONG)]
    fun test_update_note_too_long_aborts() {
        let owner = @0xA;
        let scenario = ts::begin(owner);
        ts::next_tx(&mut scenario, owner);
        {
            mint(b"stamp", b"Karte", b"", 0, 0, b"", ts::ctx(&mut scenario));
        };
        ts::next_tx(&mut scenario, owner);
        {
            let nft = ts::take_from_sender<StateNft>(&scenario);
            let big = vector::empty<u8>();
            let i = 0;
            while (i < 513) {
                vector::push_back(&mut big, 65);
                i = i + 1;
            };
            update_state(&mut nft, 1, 0, big, ts::ctx(&mut scenario));
            ts::return_to_sender(&scenario, nft);
        };
        ts::end(scenario);
    }

    #[test]
    #[expected_failure(abort_code = E_UI_TOO_LONG)]
    fun test_mint_ui_too_long_aborts() {
        let owner = @0xA;
        let scenario = ts::begin(owner);
        ts::next_tx(&mut scenario, owner);
        {
            let big = vector::empty<u8>();
            let i = 0;
            while (i < 16001) {
                vector::push_back(&mut big, 120);
                i = i + 1;
            };
            mint(b"game", b"TooBig", big, 0, 0, b"", ts::ctx(&mut scenario));
        };
        ts::end(scenario);
    }

    #[test]
    #[expected_failure(abort_code = E_KIND_TOO_LONG)]
    fun test_mint_kind_too_long_aborts() {
        let owner = @0xA;
        let scenario = ts::begin(owner);
        ts::next_tx(&mut scenario, owner);
        {
            let kind = vector::empty<u8>();
            let i = 0;
            while (i < 65) {
                vector::push_back(&mut kind, 107);
                i = i + 1;
            };
            mint(kind, b"x", b"", 0, 0, b"", ts::ctx(&mut scenario));
        };
        ts::end(scenario);
    }

    #[test]
    fun test_append_ui_grows_past_one_chunk() {
        let owner = @0xA;
        let scenario = ts::begin(owner);
        ts::next_tx(&mut scenario, owner);
        {
            mint(b"fields", b"Karte", b"abc", 0, 0, b"", ts::ctx(&mut scenario));
        };
        ts::next_tx(&mut scenario, owner);
        {
            let nft = ts::take_from_sender<StateNft>(&scenario);
            append_ui(&mut nft, b"def", ts::ctx(&mut scenario));
            assert!(*ui_bytes(&nft) == b"abcdef", 0);
            assert!(version(&nft) == 1, 1);
            ts::return_to_sender(&scenario, nft);
        };
        ts::end(scenario);
    }

    #[test]
    #[expected_failure(abort_code = E_UI_TOO_LONG)]
    fun test_append_chunk_too_long_aborts() {
        let owner = @0xA;
        let scenario = ts::begin(owner);
        ts::next_tx(&mut scenario, owner);
        {
            mint(b"fields", b"Karte", b"", 0, 0, b"", ts::ctx(&mut scenario));
        };
        ts::next_tx(&mut scenario, owner);
        {
            let nft = ts::take_from_sender<StateNft>(&scenario);
            let big = vector::empty<u8>();
            let i = 0;
            while (i < 16001) {
                vector::push_back(&mut big, 120);
                i = i + 1;
            };
            append_ui(&mut nft, big, ts::ctx(&mut scenario));
            ts::return_to_sender(&scenario, nft);
        };
        ts::end(scenario);
    }
}
