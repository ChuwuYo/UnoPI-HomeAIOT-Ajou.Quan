#include <Arduino.h>

#include <DHT.h>

// H1+H2+H3: 双按钮异或 LED1 + KY-018 自动照明 LED2 + DHT11 温湿度（零 delay，millis 节拍）
constexpr int BTN_A_PIN = 2;  // 按下接 GND，INPUT_PULLUP
constexpr int BTN_B_PIN = 3;
constexpr int LED1_PIN = 8;  // H1 异或输出
constexpr int LED2_PIN = 9;  // H2 自动照明输出
constexpr int LIGHT_PIN = A0;  // KY-018 AO
constexpr int DHT_PIN = 4;  // DHT11 DATA
constexpr int DHT_TYPE = DHT11;

constexpr unsigned long DEBOUNCE_MS = 50;  // 机械抖动 5–50ms，取上限
constexpr unsigned long LIGHT_MS = 200;  // 光敏采样节拍
constexpr unsigned long DHT_MS = 2000;  // DHT11 采样间隔 ≥2s
constexpr unsigned long REPORT_MS = 1000;  // 串口上报节拍
constexpr unsigned long CHASE_MS = 300;  // 报警流水：两灯互斥，BlinkWithoutDelay
// KY-018 实测（2026-09-17）：环境光 ~746，手捂全暗 ~833；暗→值大→LED2 亮
// 阈值默认 790，backend 串口打开即下发 config 值同步
int lightThreshold = 790;
float tempHi = 30.0f;
float humHi = 80.0f;

DHT dht(DHT_PIN, DHT_TYPE);

int lastReadA = HIGH, lastReadB = HIGH;
int stableA = HIGH, stableB = HIGH;
unsigned long changeA = 0, changeB = 0, lastLight = 0, lastDht = 0, lastReport = 0, lastChase = 0;
bool chasePhase = false;
bool wasAlarm = false;
int lightValue = 0;
bool lastSentA = false, lastSentB = false, lastSentLed1 = false, lastSentLed2 = false;
bool lastSentManual = false;
float tempC = NAN, humPct = NAN;

// 下行状态（Pi→Uno）：manual 时 LED 取强制值，否则各自自动逻辑
bool manualMode = false;
bool forceLed1 = false;
bool forceLed2 = false;
bool forceChase = false;

// 下行行缓冲：非阻塞攒行，\n 到即解析；非法行/超长行静默丢弃
char rxBuf[128];
uint8_t rxLen = 0;

void applyDownlink(const char *line) {
    if (line[0] != '{') return;
    // 手工解析（无 JSON 库）：出现 "manual" 即手动；led 取键后第一个 0/1 数字（容忍空格）
    if (strstr(line, "\"mode\"") != nullptr) {
        manualMode = (strstr(line, "manual") != nullptr);
    }
    // 从键名之后开始扫（键名 "led1" 自带数字 1，从头扫会误命中）
    const char *p1 = strstr(line, "\"led1\"");
    if (p1 != nullptr) {
        p1 += 6;
        while (*p1 != '\0' && *p1 != '0' && *p1 != '1') ++p1;
        forceLed1 = (*p1 == '1');
    }
    const char *p2 = strstr(line, "\"led2\"");
    if (p2 != nullptr) {
        p2 += 6;
        while (*p2 != '\0' && *p2 != '0' && *p2 != '1') ++p2;
        forceLed2 = (*p2 == '1');
    }
    const char *p3 = strstr(line, "\"lightThr\"");
    if (p3 != nullptr) {
        p3 += 10;
        while (*p3 != '\0' && (*p3 < '0' || *p3 > '9')) ++p3;
        int v = 0;
        bool hasDigit = false;
        while (*p3 >= '0' && *p3 <= '9') {
            hasDigit = true;
            v = v * 10 + (*p3 - '0');
            ++p3;
        }
        if (hasDigit && v >= 0 && v <= 1023) lightThreshold = v;
    }
    const char *pt = strstr(line, "\"tempHi\"");
    if (pt != nullptr) {
        pt += 8;
        while (*pt != '\0' && *pt != '-' && *pt != '.' && (*pt < '0' || *pt > '9')) ++pt;
        const float v = atof(pt);
        if (v >= -40.0f && v <= 80.0f) tempHi = v;
    }
    const char *ph = strstr(line, "\"humHi\"");
    if (ph != nullptr) {
        ph += 7;
        while (*ph != '\0' && *ph != '-' && *ph != '.' && (*ph < '0' || *ph > '9')) ++ph;
        const float v = atof(ph);
        if (v >= 0.0f && v <= 100.0f) humHi = v;
    }
    const char *pc = strstr(line, "\"chase\"");
    if (pc != nullptr) {
        pc += 7;
        while (*pc != '\0' && *pc != '0' && *pc != '1') ++pc;
        forceChase = (*pc == '1');
    }
}

void pollDownlink() {
    while (Serial.available() > 0) {
        const char c = static_cast<char>(Serial.read());
        if (c == '\n') {
            rxBuf[rxLen] = '\0';
            applyDownlink(rxBuf);
            rxLen = 0;
        } else if (c == '\r') {
            continue;
        } else if (rxLen < sizeof(rxBuf) - 1) {
            rxBuf[rxLen++] = c;
        } else {
            rxLen = 0;
        }
    }
}

void setup() {
    Serial.begin(9600);
    pinMode(BTN_A_PIN, INPUT_PULLUP);
    pinMode(BTN_B_PIN, INPUT_PULLUP);
    pinMode(LED1_PIN, OUTPUT);
    pinMode(LED2_PIN, OUTPUT);
    digitalWrite(LED1_PIN, LOW);
    digitalWrite(LED2_PIN, LOW);
    dht.begin();
}

void printFloatOrNull(float v) {
    if (isnan(v)) {
        Serial.print(F("null"));
    } else {
        Serial.print(v, 1);
    }
}

void loop() {
    const unsigned long now = millis();

    pollDownlink();  // 先收下行，本轮即生效

    // H1: 按钮去抖 + 异或
    const int ra = digitalRead(BTN_A_PIN);
    const int rb = digitalRead(BTN_B_PIN);
    if (ra != lastReadA) {
        lastReadA = ra;
        changeA = now;
    }
    if (rb != lastReadB) {
        lastReadB = rb;
        changeB = now;
    }
    if (now - changeA >= DEBOUNCE_MS) stableA = lastReadA;
    if (now - changeB >= DEBOUNCE_MS) stableB = lastReadB;
    const bool aPressed = (stableA == LOW);
    const bool bPressed = (stableB == LOW);

    // H2: 光敏采样（报警时也采，解除后立刻能跟阈值）
    if (now - lastLight >= LIGHT_MS) {
        lastLight = now;
        lightValue = analogRead(LIGHT_PIN);
    }

    // 报警流水最高优先级：盖过手动强制 / 异或 / 光敏
    const bool alarming = (forceChase && manualMode) ||
        (!isnan(tempC) && tempC > tempHi) || (!isnan(humPct) && humPct > humHi);
    if (alarming && !wasAlarm) {
        lastChase = now - CHASE_MS;
        chasePhase = false;
    }
    wasAlarm = alarming;
    bool led1;
    bool led2;
    if (alarming) {
        if (now - lastChase >= CHASE_MS) {
            lastChase = now;
            chasePhase = !chasePhase;
        }
        led1 = chasePhase;
        led2 = !chasePhase;
    } else if (manualMode) {
        led1 = forceLed1;
        led2 = forceLed2;
    } else {
        led1 = aPressed != bPressed;
        led2 = lightValue > lightThreshold;
    }
    digitalWrite(LED1_PIN, led1 ? HIGH : LOW);
    digitalWrite(LED2_PIN, led2 ? HIGH : LOW);

    // H3: 温湿度采样（≥2s；失败保持 NAN，上报 null）
    if (now - lastDht >= DHT_MS) {
        lastDht = now;
        const float h = dht.readHumidity();
        const float t = dht.readTemperature();
        if (!isnan(h) && !isnan(t)) {
            humPct = h;
            tempC = t;
        }
    }

    // 变化即推（按钮/LED/模式边沿，毫秒级）+ 1s 心跳（温湿度/曲线用）
    // 9600 8N1 ≈ 960 字节/s，一行 ~100 字节，事件推送占不满带宽
    if (aPressed != lastSentA || bPressed != lastSentB || led1 != lastSentLed1 || led2 != lastSentLed2 ||
        manualMode != lastSentManual || now - lastReport >= REPORT_MS) {
        lastReport = now;
        lastSentA = aPressed;
        lastSentB = bPressed;
        lastSentLed1 = led1;
        lastSentLed2 = led2;
        lastSentManual = manualMode;
        Serial.print(F("{\"t\":"));
        printFloatOrNull(tempC);
        Serial.print(F(",\"h\":"));
        printFloatOrNull(humPct);
        Serial.print(F(",\"light\":"));
        Serial.print(lightValue);
        Serial.print(F(",\"btnA\":"));
        Serial.print(aPressed ? 1 : 0);
        Serial.print(F(",\"btnB\":"));
        Serial.print(bPressed ? 1 : 0);
        Serial.print(F(",\"led1\":"));
        Serial.print(led1 ? 1 : 0);
        Serial.print(F(",\"led2\":"));
        Serial.print(led2 ? 1 : 0);
        Serial.print(F(",\"mode\":\""));
        Serial.print(manualMode ? F("manual") : F("auto"));
        Serial.print(F("\""));
        Serial.println(F("}"));
    }
}
