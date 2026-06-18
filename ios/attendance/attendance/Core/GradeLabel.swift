import Foundation

/// 卒業年オフセットから学年ラベルを生成（Web の grade-logic.ts getAutomaticLabel と同等）。
enum GradeLabel {
    static func label(forOffset offset: Int) -> String {
        switch offset {
        case ...(-11): return "OB/OG"
        case -10 ... -7: return "大\(-(offset + 6))"
        case -6 ... -4: return "高\(-(offset + 3))"
        case -3 ... -1: return "中\(-offset)"
        case 0 ... 5: return "小\(6 - offset)"
        case 6: return "年長"
        case 7: return "年中"
        case 8: return "年少"
        case 9: return "2歳児"
        case 10: return "1歳児"
        case 11: return "0歳児"
        default: return "\(offset)"
        }
    }
}
