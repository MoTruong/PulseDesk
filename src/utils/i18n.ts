import type { AppLanguage, WallpaperPresetId } from '../types/activity';

export interface TranslationBundle {
  appTitle: string;
  nav: {
    overview: string;
    analytics: string;
    notes: string;
    settings: string;
    overviewBreadcrumb: string;
    analyticsBreadcrumb: string;
    notesBreadcrumb: string;
    settingsBreadcrumb: string;
    mainNavAria: string;
    openMenuAria: string;
    closeMenuAria: string;
  };
  header: {
    appearanceBtn: string;
    appearanceAria: string;
    todayNoteFull: string;
    todayNoteShort: string;
  };
  sensor: {
    label: string;
    active: string;
    idle: string;
    paused: string;
    noInputPrefix: string;
    pause: string;
    resume: string;
  };
  summary: {
    regionAria: string;
    activeToday: string;
    idleToday: string;
    idleThresholdPrefix: string;
    realInteractions: string;
    keysUnit: string;
    clicksUnit: string;
    dailyGoalProgress: string;
  };
  heatmap: {
    sectionAria: string;
    totalActiveDays: string;
    maxStreak: string;
    currentStreak: string;
    totalTime: string;
    periodSelectAria: string;
    rolling12m: string;
    yearPrefix: string;
    hoverHintPrefix: string;
    hoverHintSuffix: string;
    less: string;
    more: string;
    hasNoteLegend: string;
    cellAriaActive: string;
    cellAriaHasNote: string;
    tooltipActiveVerb: string;
    tooltipNoActivity: string;
    tooltipOnPrep: string;
  };
  inspector: {
    titlePrefix: string;
    liveTrackingPrefix: string;
    goalReached: (pct: number, hours: number) => string;
    focusLabel: string;
    realActive: string;
    idleScreenOn: string;
    totalDuration: string;
    hourlyTitle: string;
    noData: string;
    hourTooltip: (hourStr: string, mins: number) => string;
    keystrokes: string;
    clicksAndMoves: string;
  };
  notePanel: {
    titlePrefix: string;
    savedLocally: string;
    notCreated: string;
    updatedAt: string;
    downloadBtn: string;
    downloadAria: (filename: string) => string;
    deleteBtn: string;
    deleteAria: (filename: string) => string;
    textareaAria: (filename: string) => string;
    placeholder: (filename: string) => string;
    wordsUnit: string;
    charsUnit: string;
    unsavedChanges: string;
    saving: string;
    saveBtn: string;
    savedStatus: (filename: string) => string;
    deletedStatus: (filename: string) => string;
    loadError: string;
    saveError: string;
    deleteError: string;
  };
  notesArchive: {
    heading: string;
    subtitlePrefix: string;
    subtitleSuffix: string;
    createBtn: string;
    createFormAria: string;
    createHeading: string;
    createSubtitle: string;
    closeCreateAria: string;
    dateLabel: string;
    titleLabel: string;
    titlePlaceholder: string;
    creatingBtn: string;
    openExistingBtn: string;
    createFileBtn: string;
    filenamePreview: string;
    existsNotice: string;
    invalidDateError: string;
    invalidNameError: string;
    createError: string;
    listAria: string;
    searchAria: string;
    searchPlaceholder: string;
    filesCount: (shown: number, total: number) => string;
    emptyNoFiles: string;
    emptyNoMatch: string;
    clearFilter: string;
    createFirst: string;
    defaultHeading: (shortDate: string) => string;
  };
  analytics: {
    heading: string;
    subtitle: string;
    rangeTablistAria: string;
    range7d: string;
    range30d: string;
    range12m: string;
    totalActive: string;
    activeDaysSub: (count: number) => string;
    avgDaily: string;
    highestSub: (duration: string, shortDate: string) => string;
    noDataSub: string;
    focusRate: string;
    idleSub: (duration: string) => string;
    peakHourTitle: string;
    basedOnSub: (rangeLabel: string) => string;
    barChartTitle: (rangeLabel: string) => string;
    barChartHint: string;
    hoverBarActive: string;
    hoverBarIdle: string;
    hoverBarKeys: string;
    legendActive: string;
    legendIdle: string;
    circadianTitle: string;
    circadianSub: string;
    circadianTooltip: (hourLabel: string, mins: number) => string;
    circadianPeriods: string;
    peakLabel: string;
    weekdayTitle: string;
    weekdaySub: string;
    inputRatioTitle: string;
    keyboardLabel: string;
    mouseLabel: string;
    keysStat: string;
    clicksStat: string;
    movesStat: string;
  };
  settings: {
    heading: string;
    subtitle: string;
    savedNotice: string;
    languageTitle: string;
    languageDesc: string;
    languageAria: string;
    brandCardTitle: (version: string) => string;
    brandCardDesc: string;
    brandCardTagline: string;
    updates: {
      checkBtn: string;
      checkingBtn: string;
      upToDate: (version: string) => string;
      availableTitle: (version: string) => string;
      downloadBtn: string;
      viewReleaseBtn: string;
      errorMessage: string;
      rateLimitedMessage: string;
      openReleasesBtn: string;
      offlineNote: string;
    };
    idleThresholdTitle: string;
    idleThresholdDesc: string;
    idleOptions: {
      s15: string;
      s60: string;
      s180: string;
      s300: string;
      s600: string;
    };
    dailyGoalTitle: string;
    dailyGoalDesc: string;
    goalOption: (hours: number) => string;
    toggles: {
      launchAtStartupTitle: string;
      launchAtStartupDesc: string;
      minimizeToTrayTitle: string;
      minimizeToTrayDesc: string;
      pauseOnScreenLockTitle: string;
      pauseOnScreenLockDesc: string;
    };
    storageTitle: string;
    storageDescPrefix: string;
    storageDescSuffix: string;
    openFolderBtn: string;
    activityDataLabel: string;
    notesFolderLabel: string;
  };
  appearance: {
    title: string;
    subtitle: string;
    popoverTitle: string;
    closePopoverAria: string;
    sourceLabel: string;
    flatDarkLabel: string;
    presets: Record<WallpaperPresetId, string>;
    customTitle: string;
    importBtn: string;
    replaceBtn: string;
    removeBtn: string;
    uploadingBtn: string;
    supportedFormatsHint: string;
    dimLabel: string;
    opacityLabel: string;
    blurLabel: string;
    resetSlidersBtn: string;
    backToFlatBtn: string;
    flatActiveHint: string;
    errorInvalidType: string;
    errorTooLarge: string;
    errorSaveFailed: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  vi: {
    appTitle: 'PulseDesk — Theo dõi thời gian hoạt động',
    nav: {
      overview: 'Bản ghi hoạt động',
      analytics: 'Thống kê thời gian',
      notes: 'Ghi chú (.txt)',
      settings: 'Cài đặt',
      overviewBreadcrumb: 'Bản ghi hoạt động',
      analyticsBreadcrumb: 'Thống kê thời gian',
      notesBreadcrumb: 'Ghi chú theo ngày (.txt)',
      settingsBreadcrumb: 'Cài đặt',
      mainNavAria: 'Điều hướng chính',
      openMenuAria: 'Mở menu điều hướng',
      closeMenuAria: 'Đóng thanh điều hướng',
    },
    header: {
      appearanceBtn: 'Giao diện',
      appearanceAria: 'Tùy chỉnh ảnh nền và kính mờ',
      todayNoteFull: 'Ghi chú hôm nay',
      todayNoteShort: 'Ghi chú',
    },
    sensor: {
      label: 'Cảm biến',
      active: 'Hoạt động',
      idle: 'Đang rảnh',
      paused: 'Tạm dừng',
      noInputPrefix: 'Không thao tác:',
      pause: 'Tạm dừng',
      resume: 'Tiếp tục',
    },
    summary: {
      regionAria: 'Tóm tắt hoạt động hôm nay',
      activeToday: 'Hoạt động hôm nay',
      idleToday: 'Máy mở / Rảnh hôm nay',
      idleThresholdPrefix: 'Ngưỡng rảnh:',
      realInteractions: 'Tương tác thực hôm nay',
      keysUnit: 'phím',
      clicksUnit: 'click',
      dailyGoalProgress: 'Tiến độ mục tiêu ngày',
    },
    heatmap: {
      sectionAria: 'Bản ghi hoạt động theo ngày',
      totalActiveDays: 'Tổng ngày hoạt động:',
      maxStreak: 'Chuỗi dài nhất:',
      currentStreak: 'Chuỗi hiện tại:',
      totalTime: 'Tổng thời gian:',
      periodSelectAria: 'Chọn khoảng thời gian biểu đồ nhiệt',
      rolling12m: '12 tháng qua',
      yearPrefix: 'Năm',
      hoverHintPrefix: 'Nhấn vào bất kỳ ô ngày nào để xem chi tiết tương tác và mở tệp ghi chú',
      hoverHintSuffix: 'của ngày đó.',
      less: 'Ít',
      more: 'Nhiều',
      hasNoteLegend: 'Có ghi chú',
      cellAriaActive: 'Hoạt động',
      cellAriaHasNote: 'Có ghi chú .txt',
      tooltipActiveVerb: 'hoạt động',
      tooltipNoActivity: 'Chưa hoạt động',
      tooltipOnPrep: 'vào',
    },
    inspector: {
      titlePrefix: 'Chi tiết ngày',
      liveTrackingPrefix: 'Đang ghi nhận trực tiếp · ',
      goalReached: (pct, hours) => `Đạt ${pct}% mục tiêu (${hours}g/ngày)`,
      focusLabel: 'Tập trung',
      realActive: 'Hoạt động thực',
      idleScreenOn: 'Máy mở / Rảnh',
      totalDuration: 'Tổng thời lượng',
      hourlyTitle: 'Phân bổ hoạt động theo 24 giờ',
      noData: 'Chưa có dữ liệu tương tác được ghi nhận trong ngày này.',
      hourTooltip: (hourStr, mins) => `${hourStr}:00 – ${mins} phút hoạt động`,
      keystrokes: 'Phím gõ',
      clicksAndMoves: 'Click & Di chuyển',
    },
    notePanel: {
      titlePrefix: 'Ghi chú ngày',
      savedLocally: 'Đã lưu cục bộ',
      notCreated: 'Chưa tạo tệp',
      updatedAt: 'Cập nhật',
      downloadBtn: 'Tải .txt',
      downloadAria: (f) => `Tải xuống tệp ${f}`,
      deleteBtn: 'Xóa',
      deleteAria: (f) => `Xóa tệp ${f}`,
      textareaAria: (f) => `Nội dung tệp ghi chú ${f}`,
      placeholder: (f) =>
        `Viết ghi chú cho tệp ${f}...\nNội dung được lưu trực tiếp thành tệp văn bản thuần trên máy của bạn.`,
      wordsUnit: 'từ',
      charsUnit: 'ký tự',
      unsavedChanges: 'Chưa lưu thay đổi',
      saving: 'Đang lưu...',
      saveBtn: 'Lưu file .txt',
      savedStatus: (f) => `Đã lưu ${f}`,
      deletedStatus: (f) => `Đã xóa ${f}`,
      loadError: 'Không thể tải tệp ghi chú cục bộ.',
      saveError: 'Lỗi khi lưu tệp ghi chú .txt.',
      deleteError: 'Không thể xóa tệp ghi chú.',
    },
    notesArchive: {
      heading: 'Kho tệp ghi chú theo ngày (.txt)',
      subtitlePrefix: 'Lưu mỗi ghi chú thành tệp',
      subtitleSuffix: 'độc lập trên máy cục bộ. Mở lại các ngày trước để tiếp tục chỉnh sửa bất cứ lúc nào.',
      createBtn: 'Tạo ghi chú mới',
      createFormAria: 'Tạo tệp ghi chú .txt mới',
      createHeading: 'Tạo tệp ghi chú .txt mới',
      createSubtitle: 'Chọn ngày và thêm chủ đề (tùy chọn) để tạo tệp mới hoặc nhiều ghi chú trong cùng một ngày.',
      closeCreateAria: 'Đóng khung tạo ghi chú mới',
      dateLabel: 'Ngày ghi chú',
      titleLabel: 'Chủ đề / tên phụ (tùy chọn)',
      titlePlaceholder: 'VD: Họp nhóm, Kế hoạch tuần...',
      creatingBtn: 'Đang tạo...',
      openExistingBtn: 'Mở tệp có sẵn',
      createFileBtn: 'Tạo tệp .txt',
      filenamePreview: 'Tên tệp sẽ lưu:',
      existsNotice: 'Tệp này đã tồn tại — nhập tên phụ để tạo thêm tệp mới hoặc nhấn Mở tệp có sẵn.',
      invalidDateError: 'Vui lòng chọn một ngày hợp lệ.',
      invalidNameError: 'Tên tệp ghi chú không hợp lệ.',
      createError: 'Không thể tạo tệp ghi chú .txt mới.',
      listAria: 'Danh sách tệp ghi chú .txt đã lưu',
      searchAria: 'Tìm kiếm tệp ghi chú theo ngày hoặc nội dung',
      searchPlaceholder: 'Tìm theo ngày hoặc nội dung...',
      filesCount: (shown, total) => `${shown} / ${total} tệp .txt cục bộ`,
      emptyNoFiles: 'Chưa có tệp ghi chú .txt nào được lưu.',
      emptyNoMatch: 'Không tìm thấy tệp ghi chú phù hợp.',
      clearFilter: 'Xóa bộ lọc',
      createFirst: 'Tạo ghi chú đầu tiên',
      defaultHeading: (shortDate) => `Ghi chú ngày ${shortDate}\n\n`,
    },
    analytics: {
      heading: 'Thống kê thời gian đa chiều',
      subtitle: 'So sánh thời gian tương tác thực tế với thời gian máy mở nhàn rỗi theo nhiều góc nhìn.',
      rangeTablistAria: 'Khoảng thời gian thống kê',
      range7d: '7 ngày qua',
      range30d: '30 ngày qua',
      range12m: '12 tháng qua',
      totalActive: 'Tổng thời gian hoạt động',
      activeDaysSub: (count) => `${count} ngày có hoạt động`,
      avgDaily: 'Trung bình mỗi ngày hoạt động',
      highestSub: (duration, shortDate) => `Cao nhất: ${duration} (${shortDate})`,
      noDataSub: 'Chưa có dữ liệu',
      focusRate: 'Tỷ lệ tương tác thực',
      idleSub: (duration) => `Rảnh / không thao tác: ${duration}`,
      peakHourTitle: 'Khung giờ tập trung cao nhất',
      basedOnSub: (rangeLabel) => `Dựa trên dữ liệu ${rangeLabel.toLowerCase()}`,
      barChartTitle: (rangeLabel) => `Biểu đồ Hoạt động thực và Thời gian rảnh (${rangeLabel})`,
      barChartHint: 'Di chuột vào từng cột để xem chi tiết thời lượng hoạt động và nhàn rỗi.',
      hoverBarActive: 'Hoạt động',
      hoverBarIdle: 'Rảnh',
      hoverBarKeys: 'Phím',
      legendActive: 'Hoạt động thực',
      legendIdle: 'Máy mở / Rảnh',
      circadianTitle: 'Nhịp sinh học sử dụng máy (00h – 23h)',
      circadianSub: 'Số phút hoạt động trung bình theo từng khung giờ trong ngày.',
      circadianTooltip: (hourLabel, mins) => `${hourLabel}: trung bình ${mins} phút`,
      circadianPeriods: 'Sáng (06–12h) · Chiều (12–18h) · Tối (18–24h)',
      peakLabel: 'Đỉnh:',
      weekdayTitle: 'Trung bình theo thứ trong tuần',
      weekdaySub: 'Thời lượng làm việc thực tế trung bình mỗi thứ từ Thứ Hai đến Chủ Nhật.',
      inputRatioTitle: 'Tỷ trọng tương tác thiết bị',
      keyboardLabel: 'Bàn phím',
      mouseLabel: 'Chuột',
      keysStat: 'Phím:',
      clicksStat: 'Click:',
      movesStat: 'Di chuột:',
    },
    settings: {
      heading: 'Cài đặt',
      subtitle: 'Tùy chỉnh ngôn ngữ, ngưỡng phát hiện nhàn rỗi, mục tiêu ngày và vị trí lưu tệp trên máy.',
      savedNotice: 'Đã lưu cấu hình cục bộ',
      languageTitle: 'Ngôn ngữ hiển thị',
      languageDesc: 'Chuyển đổi nhanh toàn bộ giao diện, lịch hoạt động và nhãn thống kê giữa Tiếng Việt và Tiếng Anh.',
      languageAria: 'Chọn ngôn ngữ giao diện',
      brandCardTitle: (version) => `Phiên bản ${version} · Hoạt động ngoại tuyến trên máy tính`,
      brandCardDesc: 'Theo dõi thời gian tương tác thực trước máy tính và lưu nhật ký công việc từng ngày thành tệp .txt cục bộ.',
      brandCardTagline: 'Ngoại tuyến 100%',
      updates: {
        checkBtn: 'Kiểm tra cập nhật',
        checkingBtn: 'Đang kiểm tra...',
        upToDate: (version) => `Bạn đang dùng phiên bản mới nhất (${version}).`,
        availableTitle: (version) => `Đã có phiên bản mới v${version}`,
        downloadBtn: 'Tải bản cài đặt',
        viewReleaseBtn: 'Xem ghi chú phát hành',
        errorMessage: 'Không thể kết nối GitHub Releases lúc này.',
        rateLimitedMessage: 'GitHub API tạm giới hạn lượt truy vấn. Vui lòng mở trang phát hành.',
        openReleasesBtn: 'Mở trang Releases',
        offlineNote: 'Chỉ kết nối GitHub khi bạn bấm kiểm tra.',
      },
      idleThresholdTitle: 'Ngưỡng phát hiện không có người dùng (Nhàn rỗi)',
      idleThresholdDesc: 'Nếu không có tín hiệu bàn phím hoặc chuột trong khoảng thời gian này, ứng dụng sẽ chuyển sang trạng thái Đang rảnh.',
      idleOptions: {
        s15: '15 giây (Thử nhanh)',
        s60: '1 phút',
        s180: '3 phút (Khuyên dùng)',
        s300: '5 phút',
        s600: '10 phút',
      },
      dailyGoalTitle: 'Mục tiêu thời gian hoạt động mỗi ngày',
      dailyGoalDesc: 'Dùng để tính 4 cấp độ màu xanh lá trên bản đồ nhiệt hoạt động.',
      goalOption: (h) => `${h} giờ / ngày`,
      toggles: {
        launchAtStartupTitle: 'Tự động khởi chạy khi mở máy tính',
        launchAtStartupDesc: 'Khởi chạy ngầm cùng hệ điều hành để theo dõi liền mạch ngay khi mở máy.',
        minimizeToTrayTitle: 'Thu nhỏ vào khay hệ thống khi đóng cửa sổ',
        minimizeToTrayDesc: 'Ứng dụng tiếp tục chạy ngầm để ghi nhận thời gian. Nhấn vào biểu tượng trên thanh tác vụ để mở nhanh.',
        pauseOnScreenLockTitle: 'Tự động ghi nhận rảnh khi khóa màn hình hoặc ngủ máy',
        pauseOnScreenLockDesc: 'Tự động loại trừ khoảng thời gian màn hình khóa hoặc máy ở chế độ ngủ khỏi thời lượng hoạt động.',
      },
      storageTitle: 'Lưu trữ ngoại tuyến trên máy cục bộ',
      storageDescPrefix: '100% dữ liệu hoạt động và tệp ghi chú',
      storageDescSuffix: 'được lưu trực tiếp trên ổ cứng, không gửi lên máy chủ ngoài.',
      openFolderBtn: 'Mở thư mục ghi chú',
      activityDataLabel: 'Dữ liệu hoạt động',
      notesFolderLabel: 'Thư mục ghi chú từng ngày (.txt)',
    },
    appearance: {
      title: 'Giao diện & Hình nền (Kính mờ)',
      subtitle:
        'Giữ nền tối phẳng mặc định hoặc chọn mẫu nền / nhập ảnh yêu thích để bật các thẻ kính mờ bán trong suốt.',
      popoverTitle: 'Tinh chỉnh giao diện & Kính mờ',
      closePopoverAria: 'Đóng bảng tinh chỉnh giao diện',
      sourceLabel: 'Nguồn hình nền',
      flatDarkLabel: 'Tối phẳng',
      presets: {
        'emerald-aurora': 'Cực quang xanh',
        'midnight-mesh': 'Đêm xanh lam',
        'obsidian-dusk': 'Hoàng hôn trầm',
        'cyber-forest': 'Rừng ngọc bích',
      },
      customTitle: 'Ảnh của bạn',
      importBtn: 'Nhập ảnh nền',
      replaceBtn: 'Đổi ảnh khác',
      removeBtn: 'Xóa ảnh',
      uploadingBtn: 'Đang lưu ảnh...',
      supportedFormatsHint: 'Hỗ trợ PNG, JPG, WebP, GIF (tối đa 12 MB). Ảnh được sao chép vào thư mục dữ liệu cục bộ.',
      dimLabel: 'Độ tối ảnh nền',
      opacityLabel: 'Độ đục thẻ kính',
      blurLabel: 'Độ mờ kính (Blur)',
      resetSlidersBtn: 'Đặt lại thông số',
      backToFlatBtn: 'Về tối phẳng',
      flatActiveHint: 'Chọn một mẫu nền hoặc nhập ảnh từ máy để kích hoạt hiệu ứng thẻ kính mờ.',
      errorInvalidType: 'Chỉ hỗ trợ ảnh định dạng PNG, JPG, WebP hoặc GIF.',
      errorTooLarge: 'Kích thước ảnh vượt quá giới hạn 12 MB.',
      errorSaveFailed: 'Không thể lưu ảnh nền vào bộ nhớ cục bộ.',
    },
  },
  en: {
    appTitle: 'PulseDesk — Computer Activity Tracker',
    nav: {
      overview: 'Activity Log',
      analytics: 'Time Analytics',
      notes: 'Daily Notes (.txt)',
      settings: 'Settings',
      overviewBreadcrumb: 'Activity Log',
      analyticsBreadcrumb: 'Time Analytics',
      notesBreadcrumb: 'Daily Notes (.txt)',
      settingsBreadcrumb: 'Settings',
      mainNavAria: 'Main navigation',
      openMenuAria: 'Open navigation menu',
      closeMenuAria: 'Close navigation menu',
    },
    header: {
      appearanceBtn: 'Theme',
      appearanceAria: 'Customize wallpaper and frosted glass',
      todayNoteFull: "Today's Note",
      todayNoteShort: 'Notes',
    },
    sensor: {
      label: 'Sensor',
      active: 'Active',
      idle: 'Idle',
      paused: 'Paused',
      noInputPrefix: 'Idle timer:',
      pause: 'Pause',
      resume: 'Resume',
    },
    summary: {
      regionAria: "Today's activity summary",
      activeToday: 'Active Today',
      idleToday: 'Unattended / Idle',
      idleThresholdPrefix: 'Idle threshold:',
      realInteractions: 'Real Inputs Today',
      keysUnit: 'keys',
      clicksUnit: 'clicks',
      dailyGoalProgress: 'Daily Goal Progress',
    },
    heatmap: {
      sectionAria: 'Daily activity heatmap',
      totalActiveDays: 'Total active days:',
      maxStreak: 'All-time max streak:',
      currentStreak: 'Current streak:',
      totalTime: 'Total time:',
      periodSelectAria: 'Select heatmap timeframe',
      rolling12m: 'Past 12 months',
      yearPrefix: 'Year',
      hoverHintPrefix: 'Click any day square to inspect real input details and open its',
      hoverHintSuffix: 'note file.',
      less: 'Less',
      more: 'More',
      hasNoteLegend: 'Has note',
      cellAriaActive: 'Active',
      cellAriaHasNote: 'Has .txt note',
      tooltipActiveVerb: 'active',
      tooltipNoActivity: 'No activity',
      tooltipOnPrep: 'on',
    },
    inspector: {
      titlePrefix: 'Activity on',
      liveTrackingPrefix: 'Tracking live · ',
      goalReached: (pct, hours) => `${pct}% of daily goal (${hours}h/day)`,
      focusLabel: 'Focus',
      realActive: 'Active Time',
      idleScreenOn: 'Idle / Away',
      totalDuration: 'Total Tracked',
      hourlyTitle: '24-Hour Activity Distribution',
      noData: 'No user interaction was recorded on this day.',
      hourTooltip: (hourStr, mins) => `${hourStr}:00 – ${mins} active mins`,
      keystrokes: 'Keystrokes',
      clicksAndMoves: 'Clicks & Moves',
    },
    notePanel: {
      titlePrefix: 'Note for',
      savedLocally: 'Saved locally',
      notCreated: 'Not created yet',
      updatedAt: 'Updated',
      downloadBtn: 'Export .txt',
      downloadAria: (f) => `Download ${f}`,
      deleteBtn: 'Delete',
      deleteAria: (f) => `Delete ${f}`,
      textareaAria: (f) => `Contents of ${f}`,
      placeholder: (f) =>
        `Write notes for ${f}...\nSaved directly as a plain UTF-8 .txt file on your computer.`,
      wordsUnit: 'words',
      charsUnit: 'chars',
      unsavedChanges: 'Unsaved changes',
      saving: 'Saving...',
      saveBtn: 'Save .txt',
      savedStatus: (f) => `Saved ${f}`,
      deletedStatus: (f) => `Deleted ${f}`,
      loadError: 'Unable to load local note file.',
      saveError: 'Unable to save .txt note file.',
      deleteError: 'Unable to delete .txt note file.',
    },
    notesArchive: {
      heading: 'Daily Plain-Text Notes (.txt)',
      subtitlePrefix: 'Each note is saved as an independent',
      subtitleSuffix: 'file on your local drive. Reopen any past day to keep editing anytime.',
      createBtn: 'New Note',
      createFormAria: 'Create a new .txt note file',
      createHeading: 'Create New .txt Note',
      createSubtitle: 'Pick a date and optional topic to create a new file or keep multiple notes on the same day.',
      closeCreateAria: 'Close new note form',
      dateLabel: 'Note date',
      titleLabel: 'Topic / suffix (optional)',
      titlePlaceholder: 'e.g., Team sync, Weekly plan...',
      creatingBtn: 'Creating...',
      openExistingBtn: 'Open existing',
      createFileBtn: 'Create .txt',
      filenamePreview: 'File name:',
      existsNotice: 'This file already exists — enter a topic suffix for a new file, or click Open existing.',
      invalidDateError: 'Please choose a valid date.',
      invalidNameError: 'Invalid note filename.',
      createError: 'Unable to create new .txt note file.',
      listAria: 'Saved .txt note files',
      searchAria: 'Search notes by date or content',
      searchPlaceholder: 'Search by date or content...',
      filesCount: (shown, total) => `${shown} / ${total} local .txt files`,
      emptyNoFiles: 'No .txt notes saved yet.',
      emptyNoMatch: 'No matching note files found.',
      clearFilter: 'Clear filter',
      createFirst: 'Create first note',
      defaultHeading: (shortDate) => `Daily note (${shortDate})\n\n`,
    },
    analytics: {
      heading: 'Multi-View Time Analytics',
      subtitle: 'Compare real keyboard and mouse engagement against unattended idle time across multiple perspectives.',
      rangeTablistAria: 'Analytics time range',
      range7d: 'Past 7 days',
      range30d: 'Past 30 days',
      range12m: 'Past 12 months',
      totalActive: 'Total Active Time',
      activeDaysSub: (count) => `${count} active days`,
      avgDaily: 'Daily Active Average',
      highestSub: (duration, shortDate) => `Peak day: ${duration} (${shortDate})`,
      noDataSub: 'No data yet',
      focusRate: 'Active Focus Ratio',
      idleSub: (duration) => `Idle / unattended: ${duration}`,
      peakHourTitle: 'Most Productive Hour',
      basedOnSub: (rangeLabel) => `Based on ${rangeLabel.toLowerCase()}`,
      barChartTitle: (rangeLabel) => `Active vs. Idle Time Breakdown (${rangeLabel})`,
      barChartHint: 'Hover any bar to inspect exact active time, idle time, and keystrokes.',
      hoverBarActive: 'Active',
      hoverBarIdle: 'Idle',
      hoverBarKeys: 'Keys',
      legendActive: 'Active Time',
      legendIdle: 'Idle / Screen On',
      circadianTitle: '24-Hour Usage Rhythm (00h – 23h)',
      circadianSub: 'Average active minutes recorded per hour of the day.',
      circadianTooltip: (hourLabel, mins) => `${hourLabel}: avg ${mins} mins`,
      circadianPeriods: 'Morning (06–12h) · Afternoon (12–18h) · Evening (18–24h)',
      peakLabel: 'Peak:',
      weekdayTitle: 'Average by Day of Week',
      weekdaySub: 'Mean active time from Monday through Sunday.',
      inputRatioTitle: 'Hardware Input Split',
      keyboardLabel: 'Keyboard',
      mouseLabel: 'Mouse',
      keysStat: 'Keys:',
      clicksStat: 'Clicks:',
      movesStat: 'Moves:',
    },
    settings: {
      heading: 'Settings',
      subtitle: 'Customize interface language, idle detection, daily goals, and local file storage.',
      savedNotice: 'Local settings saved',
      languageTitle: 'Interface Language',
      languageDesc: 'Instantly switch all menus, activity heatmaps, charts, and daily note controls between Vietnamese and English.',
      languageAria: 'Select interface language',
      brandCardTitle: (version) => `Version ${version} · Local Offline Desktop App`,
      brandCardDesc: 'Tracks real keyboard and mouse engagement and saves daily plain-text .txt notes directly on your computer.',
      brandCardTagline: '100% Offline',
      updates: {
        checkBtn: 'Check for Updates',
        checkingBtn: 'Checking...',
        upToDate: (version) => `You are on the latest version (${version}).`,
        availableTitle: (version) => `New version v${version} is available`,
        downloadBtn: 'Download Installer',
        viewReleaseBtn: 'View Release Notes',
        errorMessage: 'Unable to reach GitHub Releases right now.',
        rateLimitedMessage: 'GitHub API rate limit reached. Open the releases page directly.',
        openReleasesBtn: 'Open Releases',
        offlineNote: 'Only connects to GitHub when you click check.',
      },
      idleThresholdTitle: 'Idle / Unattended Detection Threshold',
      idleThresholdDesc: 'When no keyboard or mouse input is detected for this duration, tracking switches to Idle.',
      idleOptions: {
        s15: '15 seconds (Quick test)',
        s60: '1 minute',
        s180: '3 minutes (Recommended)',
        s300: '5 minutes',
        s600: '10 minutes',
      },
      dailyGoalTitle: 'Daily Active Time Goal',
      dailyGoalDesc: 'Calibrates the 4 green intensity levels across the activity heatmap.',
      goalOption: (h) => `${h} hours / day`,
      toggles: {
        launchAtStartupTitle: 'Launch automatically on system startup',
        launchAtStartupDesc: 'Starts quietly with your operating system so tracking begins right after sign-in.',
        minimizeToTrayTitle: 'Minimize to System Tray when closed',
        minimizeToTrayDesc: 'Keeps tracking quietly in the background. Click the taskbar or menu bar icon anytime to reopen.',
        pauseOnScreenLockTitle: 'Mark idle automatically on screen lock or sleep',
        pauseOnScreenLockDesc: 'Automatically excludes locked screen and system sleep intervals from active time.',
      },
      storageTitle: 'Offline Local Storage',
      storageDescPrefix: '100% of activity logs and',
      storageDescSuffix: 'daily notes stay on your local hard drive with zero external uploads.',
      openFolderBtn: 'Open Notes Folder',
      activityDataLabel: 'Activity Log File',
      notesFolderLabel: 'Daily Notes Directory (.txt)',
    },
    appearance: {
      title: 'Appearance & Wallpaper (Frosted Glass)',
      subtitle:
        'Keep the flat dark default or pick a preset / import your own wallpaper to turn cards into layered frosted glass.',
      popoverTitle: 'Appearance & Glass Studio',
      closePopoverAria: 'Close appearance panel',
      sourceLabel: 'Background source',
      flatDarkLabel: 'Flat Dark',
      presets: {
        'emerald-aurora': 'Emerald Aurora',
        'midnight-mesh': 'Midnight Mesh',
        'obsidian-dusk': 'Obsidian Dusk',
        'cyber-forest': 'Cyber Forest',
      },
      customTitle: 'Your Photo',
      importBtn: 'Import Image',
      replaceBtn: 'Change Image',
      removeBtn: 'Remove',
      uploadingBtn: 'Saving...',
      supportedFormatsHint: 'Supports PNG, JPG, WebP, GIF (up to 12 MB). Copied safely into local app data.',
      dimLabel: 'Background Dim',
      opacityLabel: 'Card Opacity',
      blurLabel: 'Glass Blur',
      resetSlidersBtn: 'Reset Sliders',
      backToFlatBtn: 'Flat Dark',
      flatActiveHint: 'Pick a preset or import a photo to activate frosted glass cards.',
      errorInvalidType: 'Unsupported format. Use PNG, JPG, WebP, or GIF.',
      errorTooLarge: 'Image exceeds the 12 MB size limit.',
      errorSaveFailed: 'Could not save the wallpaper locally.',
    },
  },
};

export function getTranslations(lang: AppLanguage): TranslationBundle {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.vi;
}

export function getIntlLocale(lang: AppLanguage): string {
  return lang === 'en' ? 'en-US' : 'vi-VN';
}
