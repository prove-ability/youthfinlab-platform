import { describe, it, expect } from "vitest";
import {
  normalizeQuizAnswer,
  gradeQuizAnswer,
  generateInitialHint,
  calculateQuizReward,
  parseAcceptedAnswersInput,
  calculateInterestRate,
  calculateDailyInterest,
  validateBankTransfer,
  validateItemPurchase,
  resolveDayAdvance,
  buildFinancialReport,
  buildFinancialReportFromAggregates,
  escapeCsvCell,
  buildStudentsReportCsv,
  resolvePlayerMovement,
  computeCameraPosition,
  detectActiveZone,
  detectOxPad,
  detectSpeedPad,
  detectDiscoverySpot,
  detectStaircase,
  getCampusFloor,
  createInitialNpcs,
  stepNpcActor,
  CAMPUS_STAIRCASES,
  CAMPUS_UPPER_FLOOR_Y,
  FREE_AVATAR_CHARACTERS,
  FREE_AVATAR_HAIR_STYLES,
  FREE_AVATAR_OUTFITS,
  FREE_AVATAR_HATS,
  FREE_AVATAR_EYEWEAR,
  FREE_AVATAR_PETS,
  FREE_HAIR_COLORS,
  getAvatarCharacterModelUrl,
  isFreeAvatarOptionForSlot,
  resolveAvatarCharacterId,
  sanitizeFreeAvatarEquipped,
  createRandomFreeAvatarStyle,
  METAVERSE_ITEMS,
  SEED_METAVERSE_QUIZZES,
  getItemById,
  getSeedQuizzesByTrack,
  GOLDEN_PIGGYBANK_ITEM_ID,
  INSURANCE_ITEM_ID,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  VIEWPORT_WIDTH,
  VIEWPORT_HEIGHT,
  PLAYER_SPAWN,
  OX_PAD_O,
  OX_PAD_X,
  SOLID_OBSTACLES,
  SPEED_BOOST_PADS,
  TOWN_DISCOVERY_SPOTS,
  TOWN_ZONES,
} from "@repo/utils/metaverse";

describe("Metaverse Catalog & Seed Data integrity", () => {
  it("contains 45 balanced quizzes across elementary, middle, and high tracks", () => {
    expect(SEED_METAVERSE_QUIZZES).toHaveLength(45);
    for (const track of ["elementary", "middle", "high"] as const) {
      const list = getSeedQuizzesByTrack(track);
      expect(list).toHaveLength(15);
      expect(list.filter((q) => q.quizType === "ox")).toHaveLength(9);
      expect(list.filter((q) => q.quizType === "short")).toHaveLength(6);
      for (const q of list) {
        expect(q.acceptedAnswers.length).toBeGreaterThan(0);
        expect(q.rewardAmount).toBeGreaterThan(0);
      }
    }
  });

  it("excludes weapon items and separates wants vs assets cleanly", () => {
    const ids = new Set(METAVERSE_ITEMS.map((i) => i.id));
    expect(ids.size).toBe(METAVERSE_ITEMS.length);
    for (const item of METAVERSE_ITEMS) {
      expect(item.price).toBeGreaterThanOrEqual(500);
      expect(item.name).not.toMatch(/칼|총|무기|검|폭탄/);
    }
    expect(getItemById(INSURANCE_ITEM_ID)?.consumable).toBe(true);
    expect(getItemById(GOLDEN_PIGGYBANK_ITEM_ID)?.consumable).toBe(false);
  });
});

describe("Quiz Grading, Normalization, Hints & Rewards", () => {
  it("normalizes whitespace, case, and punctuation for short answers", () => {
    expect(normalizeQuizAnswer("  용돈 기입장! ")).toBe("용돈기입장");
    expect(normalizeQuizAnswer("E.T.F.")).toBe("etf");
    expect(normalizeQuizAnswer("72의 법칙~")).toBe("72의법칙");
  });

  it("grades OX and short-answer quizzes accurately", () => {
    expect(gradeQuizAnswer("ox", "o", ["O"])).toBe(true);
    expect(gradeQuizAnswer("ox", "⭕", ["O"])).toBe(true);
    expect(gradeQuizAnswer("ox", "x", ["O"])).toBe(false);
    expect(gradeQuizAnswer("ox", "maybe", ["O"])).toBe(false);

    expect(
      gradeQuizAnswer("short", "  용돈 기입장 ", ["용돈기입장", "가계부"]),
    ).toBe(true);
    expect(gradeQuizAnswer("short", "etf", ["ETF", "상장지수펀드"])).toBe(true);
    expect(gradeQuizAnswer("short", "오답", ["용돈기입장"])).toBe(false);
    expect(gradeQuizAnswer("short", "   ", ["용돈기입장"])).toBe(false);
  });

  it("generates Hangul initial consonant hints and masks English/numbers", () => {
    expect(generateInitialHint("용돈기입장")).toBe("ㅇㄷㄱㅇㅈ");
    expect(generateInitialHint("기회 비용")).toBe("ㄱㅎ ㅂㅇ");
    expect(generateInitialHint("ETF")).toBe("E_F");
    expect(generateInitialHint("72")).toBe("7_");
    expect(generateInitialHint("")).toBe("");
  });

  it("parses comma-separated instructor accepted answers with deduplication", () => {
    expect(parseAcceptedAnswersInput("예금, 정기 예금, 정기예금,  ")).toEqual([
      "예금",
      "정기 예금",
    ]);
  });

  it("calculates streak bonuses, zero penalty on wrong, and anti-farming review rewards", () => {
    const wrong = calculateQuizReward({
      baseReward: 1000,
      isCorrect: false,
      previousStreak: 4,
      alreadySolvedCorrectly: false,
    });
    expect(wrong).toEqual({
      rewardEarned: 0,
      nextStreak: 0,
      streakBonus: 0,
      isReviewReward: false,
    });

    const first = calculateQuizReward({
      baseReward: 1000,
      isCorrect: true,
      previousStreak: 0,
      alreadySolvedCorrectly: false,
    });
    expect(first.rewardEarned).toBe(1000);
    expect(first.nextStreak).toBe(1);

    const streak6 = calculateQuizReward({
      baseReward: 1000,
      isCorrect: true,
      previousStreak: 6,
      alreadySolvedCorrectly: false,
    });
    // capped at +50%
    expect(streak6.streakBonus).toBe(500);
    expect(streak6.rewardEarned).toBe(1500);
    expect(streak6.nextStreak).toBe(7);

    const repeat = calculateQuizReward({
      baseReward: 1000,
      isCorrect: true,
      previousStreak: 3,
      alreadySolvedCorrectly: true,
    });
    expect(repeat.rewardEarned).toBe(200);
    expect(repeat.nextStreak).toBe(3);
    expect(repeat.isReviewReward).toBe(true);
  });
});

describe("Economy Engine: Interest, Validation, Day Advance & Reports", () => {
  it("applies simple interest for elementary and compound interest for middle/high with piggybank buff", () => {
    expect(calculateInterestRate("elementary", false)).toBe(0.05);
    expect(calculateInterestRate("elementary", true)).toBe(0.08);
    expect(calculateInterestRate("high", true)).toBe(0.11);

    // Elementary simple interest uses principalDeposited (2000) even when savings grew to 2500
    const elemSimple = calculateDailyInterest({
      gradeTrack: "elementary",
      savings: 2500,
      principalDeposited: 2000,
      hasGoldenPiggyBank: false,
    });
    expect(elemSimple.interestEarned).toBe(100);

    // Middle compound uses full savings (2500 * 6% = 150)
    const midCompound = calculateDailyInterest({
      gradeTrack: "middle",
      savings: 2500,
      principalDeposited: 2000,
      hasGoldenPiggyBank: false,
    });
    expect(midCompound.interestEarned).toBe(150);

    // Zero savings yields zero interest
    expect(
      calculateDailyInterest({
        gradeTrack: "high",
        savings: 0,
        hasGoldenPiggyBank: true,
      }).interestEarned,
    ).toBe(0);
  });

  it("blocks invalid bank transfers and duplicate/underfunded item purchases", () => {
    expect(
      validateBankTransfer({ action: "deposit", amount: -100, cash: 5000, savings: 0 }).ok,
    ).toBe(false);
    expect(
      validateBankTransfer({ action: "deposit", amount: 100.5, cash: 5000, savings: 0 }).ok,
    ).toBe(false);
    expect(
      validateBankTransfer({ action: "deposit", amount: 6000, cash: 5000, savings: 0 }).ok,
    ).toBe(false);
    expect(
      validateBankTransfer({ action: "withdraw", amount: 500, cash: 0, savings: 400 }).ok,
    ).toBe(false);
    expect(
      validateBankTransfer({ action: "deposit", amount: 1500, cash: 5000, savings: 0 }),
    ).toEqual({ ok: true, amount: 1500 });

    const piggy = getItemById(GOLDEN_PIGGYBANK_ITEM_ID)!;
    expect(
      validateItemPurchase({ item: piggy, cash: 200_000, ownedQuantity: 1 }).ok,
    ).toBe(false);
    expect(
      validateItemPurchase({ item: piggy, cash: 20_000, ownedQuantity: 0 }).ok,
    ).toBe(false);

    const insurance = getItemById(INSURANCE_ITEM_ID)!;
    // Consumable allows repeat purchase
    expect(
      validateItemPurchase({ item: insurance, cash: 50_000, ownedQuantity: 2 }),
    ).toEqual({ ok: true, finalPrice: 20_000 });

    // 20% flash sale discount
    const cap = getItemById("hat-cap")!;
    expect(
      validateItemPurchase({
        item: cap,
        cash: 20_000,
        ownedQuantity: 0,
        discountPercent: 20,
      }),
    ).toEqual({ ok: true, finalPrice: 16_000 });
  });

  it("resolves virtual day advance with interest, insurance protection, and flash sale", () => {
    // Deterministic rng returning low values so both event & flash sale trigger
    const lowRng = () => 0.1;
    const protectedRes = resolveDayAdvance({
      gradeTrack: "middle",
      currentVirtualDay: 1,
      cash: 2000,
      savings: 5000,
      hasGoldenPiggyBank: true,
      insuranceCount: 1,
      ownedItemIds: [GOLDEN_PIGGYBANK_ITEM_ID, INSURANCE_ITEM_ID],
      rng: lowRng,
    });

    expect(protectedRes.newVirtualDay).toBe(2);
    expect(protectedRes.interestRateApplied).toBe(0.09);
    expect(protectedRes.interestEarned).toBe(450);
    expect(protectedRes.unexpectedEvent).not.toBeNull();
    expect(protectedRes.unexpectedEvent?.protectedByInsurance).toBe(true);
    expect(protectedRes.flashSale).not.toBeNull();
    expect(protectedRes.flashSale?.discountPercent).toBe(20);

    // High rng suppresses random event & flash sale
    const calmRes = resolveDayAdvance({
      gradeTrack: "elementary",
      currentVirtualDay: 3,
      cash: 1000,
      savings: 2000,
      hasGoldenPiggyBank: false,
      insuranceCount: 0,
      ownedItemIds: [],
      rng: () => 0.99,
    });
    expect(calmRes.unexpectedEvent).toBeNull();
    expect(calmRes.flashSale).toBeNull();
  });

  it("classifies financial personas accurately across spending/saving profiles", () => {
    const starter = buildFinancialReport({
      cash: 2000,
      savings: 0,
      impulseBuyCount: 0,
      resistedImpulseCount: 0,
      ledgerEntries: [],
      ownedItems: [],
      totalQuizAttempts: 0,
      correctQuizCount: 0,
    });
    expect(starter.personaCode).toBe("starter_learner");

    const saver = buildFinancialReport({
      cash: 1000,
      savings: 6000,
      impulseBuyCount: 0,
      resistedImpulseCount: 2,
      ledgerEntries: [
        { entryType: "quiz_reward", amount: 5000 },
        { entryType: "interest", amount: 400 },
      ],
      ownedItems: [],
      totalQuizAttempts: 5,
      correctQuizCount: 4,
    });
    expect(saver.personaCode).toBe("saver_master");
    expect(saver.savingsRate).toBe(86);
    expect(saver.quizAccuracy).toBe(80);

    const builder = buildFinancialReport({
      cash: 2000,
      savings: 3000,
      impulseBuyCount: 0,
      resistedImpulseCount: 1,
      ledgerEntries: [
        { entryType: "quiz_reward", amount: 8000 },
        { entryType: "buy_asset", amount: -3500 },
        { entryType: "buy_want", amount: -1200 },
      ],
      ownedItems: [{ itemId: GOLDEN_PIGGYBANK_ITEM_ID, quantity: 1 }],
      totalQuizAttempts: 6,
      correctQuizCount: 6,
    });
    expect(builder.personaCode).toBe("asset_builder");

    const impulse = buildFinancialReport({
      cash: 200,
      savings: 0,
      impulseBuyCount: 3,
      resistedImpulseCount: 0,
      ledgerEntries: [
        { entryType: "quiz_reward", amount: 5000 },
        { entryType: "impulse_buy", amount: -3500 },
      ],
      ownedItems: [{ itemId: "hat-cap", quantity: 1 }],
      totalQuizAttempts: 4,
      correctQuizCount: 3,
    });
    expect(impulse.personaCode).toBe("impulse_explorer");

    const balanced = buildFinancialReport({
      cash: 3000,
      savings: 1500,
      impulseBuyCount: 0,
      resistedImpulseCount: 1,
      ledgerEntries: [
        { entryType: "quiz_reward", amount: 5000 },
        { entryType: "buy_want", amount: -1200 },
        { entryType: "unexpected_expense", amount: -700 },
        { entryType: "insurance_saved", amount: 0 },
      ],
      ownedItems: [{ itemId: "hat-cap", quantity: 1 }],
      totalQuizAttempts: 3,
      correctQuizCount: 2,
    });
    expect(balanced.personaCode).toBe("balanced_planner");
    expect(balanced.insuranceSavedCount).toBe(1);
    expect(balanced.totalUnexpectedSpent).toBe(700);

    // SQL GROUP BY 집계 결과 기반 리포트와 원본 원장 기반 리포트 100% 동등성 검증
    const fromAgg = buildFinancialReportFromAggregates({
      cash: 3000,
      savings: 1500,
      impulseBuyCount: 0,
      resistedImpulseCount: 1,
      ledgerAggregates: [
        { entryType: "quiz_reward", totalAbsAmount: 5000, entryCount: 3 },
        { entryType: "buy_want", totalAbsAmount: 1200, entryCount: 1 },
        { entryType: "unexpected_expense", totalAbsAmount: 700, entryCount: 1 },
        { entryType: "insurance_saved", totalAbsAmount: 0, entryCount: 1 },
      ],
      ownedItems: [{ itemId: "hat-cap", quantity: 1 }],
      totalQuizAttempts: 3,
      correctQuizCount: 2,
    });
    expect(fromAgg).toEqual(balanced);
  });

  it("handles interest minimum floor, non-finite transfer amounts, and discount caps", () => {
    // 100원 저축 시 최소 10원 이자 보장, 50원 저축 시 0원
    expect(
      calculateDailyInterest({
        gradeTrack: "elementary",
        savings: 100,
        hasGoldenPiggyBank: false,
      }).interestEarned,
    ).toBe(10);
    expect(
      calculateDailyInterest({
        gradeTrack: "elementary",
        savings: 50,
        hasGoldenPiggyBank: false,
      }).interestEarned,
    ).toBe(0);

    // 비정상 입력(NaN, Infinity, 0, 초과 한도) 차단
    expect(
      validateBankTransfer({ action: "deposit", amount: Number.NaN, cash: 5000, savings: 0 }).ok,
    ).toBe(false);
    expect(
      validateBankTransfer({ action: "deposit", amount: Number.POSITIVE_INFINITY, cash: 5000, savings: 0 }).ok,
    ).toBe(false);
    expect(
      validateBankTransfer({ action: "withdraw", amount: 0, cash: 5000, savings: 1000 }).ok,
    ).toBe(false);

    // 할인율 99% 주입 시도 시 50% 상한 캡 적용
    const cap = getItemById("hat-cap");
    expect(cap).toBeDefined();
    expect(
      validateItemPurchase({
        item: cap,
        cash: 100_000,
        ownedQuantity: 0,
        discountPercent: 99,
      }),
    ).toEqual({ ok: true, finalPrice: 10_000 });

    // 존재하지 않는 아이템 거부
    expect(
      validateItemPurchase({
        item: undefined,
        cash: 10000,
        ownedQuantity: 0,
      }).ok,
    ).toBe(false);
  });

  it("escapes CSV cells safely against formula injection and includes UTF-8 BOM", () => {
    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell('홍길동, "초등"')).toBe('"홍길동, ""초등"""');
    const csv = buildStudentsReportCsv([
      {
        nickname: "=민수",
        gradeTrack: "초등",
        virtualDay: 3,
        cash: 1500,
        savings: 3000,
        totalAssets: 4500,
        savingsRate: 67,
        quizAccuracy: 85,
        totalQuizAttempts: 7,
        personaTitle: "계획형 저축왕",
      },
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=민수,초등,3,1500,3000,4500,67,85,7,계획형 저축왕");
  });
});

describe("2D Town Collision, Zones & NPC AI", () => {
  it("clamps movement to world boundaries and prevents walking into solid buildings", () => {
    const clampedMin = resolvePlayerMovement({ x: 5, y: 5 }, { x: -50, y: -50 });
    expect(clampedMin.x).toBeGreaterThanOrEqual(16);
    expect(clampedMin.y).toBeGreaterThanOrEqual(16);

    const clampedMax = resolvePlayerMovement(
      { x: WORLD_WIDTH - 5, y: WORLD_HEIGHT - 5 },
      { x: 100, y: 100 },
    );
    expect(clampedMax.x).toBeLessThanOrEqual(WORLD_WIDTH - 16);
    expect(clampedMax.y).toBeLessThanOrEqual(WORLD_HEIGHT - 16);

    const building = SOLID_OBSTACLES[0]!;
    const blocked = resolvePlayerMovement(
      { x: building.x - 18, y: building.y + 40 },
      { x: 40, y: 0 },
    );
    expect(blocked.x).toBe(building.x - 18);
  });

  it("accurately detects the 5 town zones, O/X pads, speed pads, discoveries, and camera clamping", () => {
    expect(detectActiveZone({ x: OX_PAD_O.x + 20, y: OX_PAD_O.y + 20 })).toBe(
      "ox_plaza",
    );
    expect(detectOxPad({ x: OX_PAD_O.x + 20, y: OX_PAD_O.y + 20 })).toBe("O");
    expect(detectOxPad({ x: OX_PAD_X.x + 20, y: OX_PAD_X.y + 20 })).toBe("X");
    expect(detectOxPad(PLAYER_SPAWN)).toBeNull();

    for (const zone of TOWN_ZONES) {
      const center = {
        x: zone.triggerRect.x + zone.triggerRect.width / 2,
        y: zone.triggerRect.y + zone.triggerRect.height / 2,
      };
      expect(detectActiveZone(center)).toBe(zone.id);
    }
    expect(detectActiveZone(PLAYER_SPAWN)).toBeNull();

    // 스피드 부스트 패드 & 숨겨진 탐험 포인트 감지
    const pad = SPEED_BOOST_PADS[0]!;
    expect(
      detectSpeedPad({
        x: pad.rect.x + pad.rect.width / 2,
        y: pad.rect.y + pad.rect.height / 2,
      })?.id,
    ).toBe(pad.id);

    expect(TOWN_DISCOVERY_SPOTS).toHaveLength(6);
    const spot = TOWN_DISCOVERY_SPOTS[0]!;
    expect(detectDiscoverySpot({ x: spot.x + 5, y: spot.y - 5 })?.id).toBe(
      spot.id,
    );

    // 2D 카메라 경계 클램핑 검증
    const topLeftCam = computeCameraPosition({
      player: { x: 20, y: 20 },
      currentCamera: { x: 0, y: 0 },
      snap: true,
    });
    expect(topLeftCam).toEqual({ x: 0, y: 0 });

    const bottomRightCam = computeCameraPosition({
      player: { x: WORLD_WIDTH - 10, y: WORLD_HEIGHT - 10 },
      currentCamera: { x: 0, y: 0 },
      snap: true,
    });
    expect(bottomRightCam).toEqual({
      x: WORLD_WIDTH - VIEWPORT_WIDTH,
      y: WORLD_HEIGHT - VIEWPORT_HEIGHT,
    });
  });

  it("keeps NPCs clear of the spawn nameplate on entry and during roaming", () => {
    // 첫 이동을 마친 뒤에도 운동장 서쪽 NPC가 최대 반경으로 동쪽에 접근하는 경우를 확인한다.
    const rng = () => 0.999;
    for (let actor of createInitialNpcs()) {
      let closest = Infinity;
      for (let frame = 0; frame < 120; frame++) {
        if (Math.abs(actor.y - PLAYER_SPAWN.y) < 110) {
          closest = Math.min(closest, Math.abs(actor.x - PLAYER_SPAWN.x));
        }
        actor = stepNpcActor(actor, 0.1, { rng });
      }
      // 20자 닉네임과 NPC 이름표를 서로 가리지 않는 간격
      expect(closest, actor.name).toBeGreaterThanOrEqual(160);
    }
  });

  it("moves NPCs toward O/X pads when an OX round is active", () => {
    const npcs = createInitialNpcs();
    expect(npcs.length).toBeGreaterThanOrEqual(6);
    let actor = npcs[0]!;
    for (let i = 0; i < 60; i++) {
      actor = stepNpcActor(actor, 0.1, { oxChoiceTarget: "X", rng: () => 0.5 });
    }
    expect(detectOxPad({ x: actor.x, y: actor.y })).toBe("X");
  });

  it("supports axis-separated sliding along solid obstacles and NPC idle roaming", () => {
    const building = SOLID_OBSTACLES[0]!;
    // 대각선 이동 시 X축은 벽에 막히더라도 Y축은 자연스럽게 슬라이딩
    const slid = resolvePlayerMovement(
      { x: building.x - 18, y: building.y + 40 },
      { x: 30, y: 20 },
    );
    expect(slid.x).toBe(building.x - 18);
    expect(slid.y).toBe(building.y + 60);

    // NPC 대기 타이머 감소 및 자유 배회
    const npcs = createInitialNpcs();
    const waiting = stepNpcActor(npcs[0]!, 0.1, { oxChoiceTarget: null });
    expect(waiting.waitTimer).toBeLessThan(npcs[0]!.waitTimer);
    expect(waiting.vx).toBe(0);
  });

  it("supports 2F/1F school campus staircases, floor detection, and railing collision", () => {
    expect(CAMPUS_STAIRCASES).toHaveLength(3);
    expect(getCampusFloor(200)).toBe("2F");
    expect(getCampusFloor(CAMPUS_UPPER_FLOOR_Y - 1)).toBe("2F");
    expect(getCampusFloor(CAMPUS_UPPER_FLOOR_Y)).toBe("1F");
    expect(getCampusFloor(700)).toBe("1F");

    // 중앙 대계단을 통해 1층 -> 2층으로 자연스럽게 통과 가능
    const centerStair = CAMPUS_STAIRCASES.find((s) => s.id === "stairs-center")!;
    const stairEntry = {
      x: centerStair.rect.x + centerStair.rect.width / 2,
      y: centerStair.rect.y + centerStair.rect.height - 4,
    };
    expect(detectStaircase(stairEntry)?.id).toBe("stairs-center");
    let pos = stairEntry;
    for (let i = 0; i < 12; i += 1) {
      pos = resolvePlayerMovement(pos, { x: 0, y: -12 });
    }
    expect(getCampusFloor(pos.y)).toBe("2F");

    // 계단이 없는 층간 난간(x: 600)은 통과 차단
    const blockedByRailing = resolvePlayerMovement(
      { x: 600, y: 500 },
      { x: 0, y: -60 },
    );
    expect(blockedByRailing.y).toBeGreaterThanOrEqual(482);
  });

  it("validates 100% free avatar studio catalog, sanitization, and random coordination", () => {
    expect(FREE_AVATAR_CHARACTERS.length).toBeGreaterThanOrEqual(12);
    expect(FREE_AVATAR_HAIR_STYLES.length).toBeGreaterThanOrEqual(6);
    expect(FREE_AVATAR_OUTFITS.length).toBeGreaterThanOrEqual(6);
    expect(FREE_AVATAR_HATS.length).toBeGreaterThanOrEqual(6);
    expect(FREE_AVATAR_EYEWEAR.length).toBeGreaterThanOrEqual(3);
    expect(FREE_AVATAR_PETS.length).toBeGreaterThanOrEqual(4);
    expect(FREE_HAIR_COLORS.length).toBeGreaterThanOrEqual(8);

    expect(isFreeAvatarOptionForSlot("character", "char-female-a")).toBe(true);
    expect(isFreeAvatarOptionForSlot("character", "char-robot")).toBe(true);
    expect(isFreeAvatarOptionForSlot("character", "char-unknown")).toBe(false);
    expect(resolveAvatarCharacterId({ character: "char-male-c" })).toBe("char-male-c");
    expect(getAvatarCharacterModelUrl({ character: "char-male-c" })).toBe(
      "/models/characters/character-male-c.gltf",
    );
    // 레거시 hair/outfit 프로필도 유효한 3D 캐릭터 ID로 안전하게 매핑
    expect(
      isFreeAvatarOptionForSlot(
        "character",
        resolveAvatarCharacterId({ hair: "hair-long", outfit: "outfit-varsity" }),
      ),
    ).toBe(true);

    expect(isFreeAvatarOptionForSlot("hair", "hair-twintail")).toBe(true);
    expect(isFreeAvatarOptionForSlot("outfit", "outfit-uniform")).toBe(true);
    expect(isFreeAvatarOptionForSlot("hat", "hat-bunny")).toBe(true);
    expect(isFreeAvatarOptionForSlot("hat", "hair-twintail")).toBe(false);
    expect(isFreeAvatarOptionForSlot("hat", "hat-unknown")).toBe(false);

    const sanitized = sanitizeFreeAvatarEquipped({
      character: "char-female-b",
      hair: "hair-long",
      hairColor: "#3B2822",
      outfit: "outfit-varsity",
      hat: "hat-hacked",
      eyewear: "eye-blush-star",
      pet: "pet-drone",
    });
    expect(sanitized).toEqual({
      character: "char-female-b",
      hair: "hair-long",
      hairColor: "#3B2822",
      outfit: "outfit-varsity",
      eyewear: "eye-blush-star",
      pet: "pet-drone",
    });

    const randomStyle = createRandomFreeAvatarStyle(() => 0.25);
    expect(randomStyle.avatarColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(randomStyle.equipped.character).toBeDefined();
    expect(randomStyle.equipped.hair).toBeDefined();
    expect(randomStyle.equipped.outfit).toBeDefined();
  });
});
