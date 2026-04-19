const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');
const livesDisplay = document.getElementById('lives');
const levelDisplay = document.getElementById('level');
const waveDisplay = document.getElementById('wave');
const finalScoreDisplay = document.getElementById('finalScore');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOver');
const startButton = document.getElementById('startButton');
const restartButton = document.getElementById('restartButton');
const easyBtn = document.getElementById('easyBtn');
const normalBtn = document.getElementById('normalBtn');
const hardBtn = document.getElementById('hardBtn');
const endlessBtn = document.getElementById('endlessBtn');

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

let gameState = 'start';
let score = 0;
let lives = 3;
let level = 1;
let wave = 1;
let enemiesKilledInWave = 0;
let enemiesPerWave = 10;
let lastTime = 0;
let deltaTime = 0;
let currentDifficulty = 'normal';
let isEndlessMode = false;

const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    space: false
};

const player = {
    x: GAME_WIDTH / 2 - 20,
    y: GAME_HEIGHT - 80,
    width: 40,
    height: 40,
    speed: 5,
    color: '#00aaff',
    lastShot: 0,
    shootCooldown: 150,
    bulletSpeed: 8,
    bulletPower: 1,
    invincible: false,
    invincibleTime: 0,
    powerLevel: 1
};

let playerBullets = [];
let enemyBullets = [];
let enemies = [];
let powerUps = [];
let particles = [];
let explosions = [];
let floatingScores = [];

let shakeIntensity = 0;
let shakeDuration = 0;
let shakeDecay = 0.9;

class Bullet {
    constructor(x, y, width, height, speed, color, isEnemy = false, angle = -Math.PI / 2) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.speed = speed;
        this.color = color;
        this.isEnemy = isEnemy;
        this.angle = angle;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        if (!this.isEnemy) {
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 10;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.shadowBlur = 0;
        }
    }

    isOffScreen() {
        return this.x < -10 || this.x > GAME_WIDTH + 10 || 
               this.y < -10 || this.y > GAME_HEIGHT + 10;
    }
}

class Enemy {
    constructor(x, y, type = 'basic') {
        this.x = x;
        this.y = y;
        this.type = type;
        this.lastShot = 0;
        this.entered = false;
        this.time = 0;
        this.hitFlashing = false;
        this.hitFlashTime = 0;
        this.hitFlashDuration = 100;
        
        switch(type) {
            case 'basic':
                this.width = 30;
                this.height = 30;
                this.color = '#ff4444';
                this.hp = 1;
                this.score = 100;
                this.shootCooldown = 2000;
                this.speed = 2;
                this.bulletSpeed = 4;
                break;
            case 'fast':
                this.width = 25;
                this.height = 25;
                this.color = '#ff8800';
                this.hp = 1;
                this.score = 150;
                this.shootCooldown = 1500;
                this.speed = 4;
                this.bulletSpeed = 4;
                break;
            case 'tank':
                this.width = 45;
                this.height = 45;
                this.color = '#aa00aa';
                this.hp = 5;
                this.score = 300;
                this.shootCooldown = 3000;
                this.speed = 1;
                this.bulletSpeed = 3;
                break;
            case 'boss':
                this.width = 80;
                this.height = 80;
                this.color = '#ff0066';
                this.hp = 50 + level * 10;
                this.maxHp = this.hp;
                this.score = 2000;
                this.shootCooldown = 500;
                this.speed = 1.5;
                this.bulletSpeed = 3;
                break;
            default:
                this.width = 30;
                this.height = 30;
                this.color = '#ff4444';
                this.hp = 1;
                this.score = 100;
                this.shootCooldown = 2000;
                this.speed = 2;
                this.bulletSpeed = 4;
        }
        
        if (currentDifficulty === 'easy') {
            this.shootCooldown = this.shootCooldown * 1.3;
            this.speed = this.speed * 0.7;
            this.bulletSpeed = this.bulletSpeed * 0.8;
        } else if (currentDifficulty === 'hard') {
            this.shootCooldown = this.shootCooldown * 0.8;
            this.speed = this.speed * 1.2;
            this.bulletSpeed = this.bulletSpeed * 1.2;
        }
        
        if (isEndlessMode && wave > 1) {
            const waveMultiplier = 1 + (wave - 1) * 0.1;
            this.speed *= waveMultiplier;
            this.hp = Math.ceil(this.hp * waveMultiplier);
            this.bulletSpeed *= waveMultiplier;
            this.shootCooldown *= Math.max(0.5, 1 - (wave - 1) * 0.02);
            if (this.type === 'boss') {
                this.maxHp = this.hp;
            }
        }
    }

    update(deltaTime) {
        this.time += deltaTime;
        const timeScale = deltaTime / 16.67;
        
        if (this.hitFlashing) {
            this.hitFlashTime -= deltaTime;
            if (this.hitFlashTime <= 0) {
                this.hitFlashing = false;
            }
        }
        
        if (!this.entered) {
            this.y += this.speed * timeScale;
            if (this.y > 50) {
                this.entered = true;
            }
            return;
        }
        
        if (this.type === 'boss') {
            this.x += Math.sin(this.time / 1000) * 2 * timeScale;
            this.y = 80 + Math.sin(this.time / 2000) * 20;
        } else if (this.type === 'fast') {
            this.x += Math.sin(this.time / 300) * 3 * timeScale;
            this.y += this.speed * 0.5 * timeScale;
        } else {
            this.y += this.speed * 0.3 * timeScale;
        }
        
        this.x = Math.max(0, Math.min(GAME_WIDTH - this.width, this.x));
    }

    draw() {
        const isFlashing = this.hitFlashing && Math.floor(Date.now() / 50) % 2 === 0;
        ctx.fillStyle = isFlashing ? '#ffffff' : this.color;
        
        if (this.type === 'boss') {
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y);
            ctx.lineTo(this.x, this.y + this.height * 0.4);
            ctx.lineTo(this.x, this.y + this.height);
            ctx.lineTo(this.x + this.width, this.y + this.height);
            ctx.lineTo(this.x + this.width, this.y + this.height * 0.4);
            ctx.closePath();
            ctx.fill();
            
            const hpRatio = this.hp / this.maxHp;
            ctx.fillStyle = '#333';
            ctx.fillRect(this.x, this.y - 15, this.width, 8);
            ctx.fillStyle = hpRatio > 0.5 ? '#00ff00' : hpRatio > 0.25 ? '#ffff00' : '#ff0000';
            ctx.fillRect(this.x, this.y - 15, this.width * hpRatio, 8);
        } else {
            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y + this.height);
            ctx.lineTo(this.x, this.y);
            ctx.lineTo(this.x + this.width, this.y);
            ctx.closePath();
            ctx.fill();
        }
        
        ctx.shadowColor = isFlashing ? '#ffffff' : this.color;
        ctx.shadowBlur = 15;
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    shoot(currentTime) {
        if (currentTime - this.lastShot < this.shootCooldown) return null;
        this.lastShot = currentTime;
        
        const bullets = [];
        const centerX = this.x + this.width / 2;
        const bottomY = this.y + this.height;
        
        if (this.type === 'boss') {
            for (let i = -2; i <= 2; i++) {
                const angle = Math.PI / 2 + i * 0.3;
                bullets.push(new Bullet(
                    centerX - 3,
                    bottomY,
                    6, 6,
                    this.bulletSpeed + level * 0.2,
                    '#ff00ff',
                    true,
                    angle
                ));
            }
            
            if (Math.random() < 0.3) {
                const angleToPlayer = Math.atan2(
                    player.y + player.height / 2 - bottomY,
                    player.x + player.width / 2 - centerX
                );
                bullets.push(new Bullet(
                    centerX - 4,
                    bottomY,
                    8, 8,
                    this.bulletSpeed + 1 + level * 0.3,
                    '#ff0000',
                    true,
                    angleToPlayer
                ));
            }
        } else if (this.type === 'tank') {
            bullets.push(new Bullet(
                centerX - 4,
                bottomY,
                8, 8,
                this.bulletSpeed,
                '#ff00ff',
                true,
                Math.PI / 2
            ));
        } else {
            bullets.push(new Bullet(
                centerX - 2,
                bottomY,
                4, 8,
                this.bulletSpeed,
                '#ff6600',
                true,
                Math.PI / 2
            ));
        }
        
        return bullets;
    }

    takeDamage(amount) {
        this.hp -= amount;
        this.hitFlashing = true;
        this.hitFlashTime = this.hitFlashDuration;
        return this.hp <= 0;
    }

    isOffScreen() {
        return this.y > GAME_HEIGHT + 50;
    }
}

class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.width = 24;
        this.height = 24;
        this.speed = 2;
        this.time = 0;
        
        switch(type) {
            case 'power':
                this.color = '#ff00ff';
                this.symbol = 'P';
                break;
            case 'shield':
                this.color = '#00ffff';
                this.symbol = 'S';
                break;
            case 'health':
                this.color = '#00ff00';
                this.symbol = '+';
                break;
            case 'bomb':
                this.color = '#ffff00';
                this.symbol = 'B';
                break;
            default:
                this.color = '#ffffff';
                this.symbol = '?';
        }
    }

    update(deltaTime) {
        this.time += deltaTime;
        this.y += this.speed;
        this.x += Math.sin(this.time / 300) * 0.5;
    }

    draw() {
        const pulse = Math.sin(this.time / 200) * 0.2 + 1;
        const size = this.width * pulse;
        const offset = (size - this.width) / 2;
        
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 20;
        
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(
            this.x + this.width / 2,
            this.y + this.height / 2,
            size / 2,
            0,
            Math.PI * 2
        );
        ctx.fill();
        
        ctx.shadowBlur = 0;
        
        ctx.fillStyle = '#000';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
            this.symbol,
            this.x + this.width / 2,
            this.y + this.height / 2
        );
    }

    isOffScreen() {
        return this.y > GAME_HEIGHT + 50;
    }
}

class Particle {
    constructor(x, y, color, speed, angle, life) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = life;
        this.maxLife = life;
        this.size = Math.random() * 3 + 1;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        this.vx *= 0.98;
        this.vy *= 0.98;
    }

    draw() {
        const alpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.globalAlpha = alpha;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1;
    }

    isDead() {
        return this.life <= 0;
    }
}

class Explosion {
    constructor(x, y, size, color) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.maxSize = size;
        this.color = color;
        this.life = 30;
        this.maxLife = 30;
    }

    update() {
        this.life--;
        this.size = this.maxSize * (1 - this.life / this.maxLife);
    }

    draw() {
        const alpha = this.life / this.maxLife;
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = alpha;
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        
        ctx.globalAlpha = 1;
    }

    isDead() {
        return this.life <= 0;
    }
}

class FloatingScore {
    constructor(x, y, score, isBoss = false) {
        this.x = x;
        this.y = y;
        this.score = score;
        this.isBoss = isBoss;
        this.life = 60;
        this.maxLife = 60;
        this.vy = -2;
    }

    update() {
        this.y += this.vy;
        this.life--;
    }

    draw() {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        if (this.isBoss) {
            ctx.font = 'bold 36px Arial';
            ctx.fillStyle = '#ff0000';
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 10;
            ctx.fillText(this.score, this.x, this.y);
            ctx.shadowBlur = 0;
        } else {
            ctx.font = 'bold 18px Arial';
            ctx.fillStyle = '#ffff00';
            ctx.shadowColor = '#ffff00';
            ctx.shadowBlur = 5;
            ctx.fillText('+' + this.score, this.x, this.y);
            ctx.shadowBlur = 0;
        }
        
        ctx.globalAlpha = 1;
    }

    isDead() {
        return this.life <= 0;
    }
}

function triggerShake(intensity, duration) {
    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeDuration = Math.max(shakeDuration, duration);
}

function updateShake(deltaTime) {
    if (shakeDuration > 0) {
        shakeDuration -= deltaTime;
        shakeIntensity *= shakeDecay;
        
        if (shakeDuration <= 0) {
            shakeIntensity = 0;
            shakeDuration = 0;
        }
    }
}

function createExplosion(x, y, color, particleCount = 20) {
    explosions.push(new Explosion(x, y, 30, color));
    
    for (let i = 0; i < particleCount; i++) {
        const angle = (Math.PI * 2 / particleCount) * i + Math.random() * 0.5;
        const speed = Math.random() * 4 + 2;
        particles.push(new Particle(x, y, color, speed, angle, 30 + Math.random() * 20));
    }
}

function createPowerUp(x, y) {
    const rand = Math.random();
    let type;
    
    if (rand < 0.3) {
        type = 'power';
    } else if (rand < 0.5) {
        type = 'shield';
    } else if (rand < 0.7) {
        type = 'health';
    } else {
        type = 'bomb';
    }
    
    powerUps.push(new PowerUp(x, y, type));
}

function spawnEnemy() {
    const types = ['basic', 'basic', 'fast', 'tank'];
    const weights = [0.5, 0.5, 0.3 + level * 0.05, 0.1 + level * 0.03];
    
    let rand = Math.random();
    let type = 'basic';
    let cumulative = 0;
    
    for (let i = 0; i < types.length; i++) {
        cumulative += weights[i];
        if (rand < cumulative / weights.reduce((a, b) => a + b, 0)) {
            type = types[i];
            break;
        }
    }
    
    const enemy = new Enemy(
        Math.random() * (GAME_WIDTH - 50) + 25,
        -50,
        type
    );
    
    enemies.push(enemy);
}

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function playerShoot(currentTime) {
    if (!keys.space || currentTime - player.lastShot < player.shootCooldown) return;
    player.lastShot = currentTime;
    
    const centerX = player.x + player.width / 2;
    const topY = player.y;
    
    if (player.powerLevel >= 3) {
        playerBullets.push(new Bullet(centerX - 2, topY, 4, 12, player.bulletSpeed, '#00ffff', false, -Math.PI / 2));
        playerBullets.push(new Bullet(centerX - 10, topY + 10, 4, 10, player.bulletSpeed, '#00ffff', false, -Math.PI / 2 - 0.2));
        playerBullets.push(new Bullet(centerX + 6, topY + 10, 4, 10, player.bulletSpeed, '#00ffff', false, -Math.PI / 2 + 0.2));
    } else if (player.powerLevel >= 2) {
        playerBullets.push(new Bullet(centerX - 6, topY, 4, 12, player.bulletSpeed, '#00ffff', false, -Math.PI / 2));
        playerBullets.push(new Bullet(centerX + 2, topY, 4, 12, player.bulletSpeed, '#00ffff', false, -Math.PI / 2));
    } else {
        playerBullets.push(new Bullet(centerX - 2, topY, 4, 12, player.bulletSpeed, '#00ffff', false, -Math.PI / 2));
    }
}

function clearEnemyBullets() {
    enemyBullets = [];
    enemies.forEach(enemy => {
        createExplosion(
            enemy.x + enemy.width / 2,
            enemy.y + enemy.height / 2,
            enemy.color,
            30
        );
        score += enemy.score;
    });
    enemies = [];
}

function playerHit() {
    if (player.invincible) return;
    
    lives--;
    livesDisplay.textContent = lives;
    
    createExplosion(
        player.x + player.width / 2,
        player.y + player.height / 2,
        '#00aaff',
        40
    );
    
    triggerShake(15, 500);
    
    if (lives <= 0) {
        gameOver();
        return;
    }
    
    player.invincible = true;
    player.invincibleTime = 2000;
    player.powerLevel = Math.max(1, player.powerLevel - 1);
}

function collectPowerUp(powerUp) {
    createExplosion(
        powerUp.x + powerUp.width / 2,
        powerUp.y + powerUp.height / 2,
        powerUp.color,
        15
    );
    
    switch(powerUp.type) {
        case 'power':
            player.powerLevel = Math.min(3, player.powerLevel + 1);
            score += 50;
            break;
        case 'shield':
            player.invincible = true;
            player.invincibleTime = 5000;
            score += 50;
            break;
        case 'health':
            lives = Math.min(5, lives + 1);
            livesDisplay.textContent = lives;
            score += 100;
            break;
        case 'bomb':
            clearEnemyBullets();
            score += 200;
            break;
    }
    
    scoreDisplay.textContent = score;
}

function updateLevel() {
    const newLevel = Math.floor(score / 2000) + 1;
    if (newLevel !== level) {
        level = newLevel;
        levelDisplay.textContent = level;
        
        if (level % 5 === 0 && !enemies.some(e => e.type === 'boss')) {
            const boss = new Enemy(GAME_WIDTH / 2 - 40, -100, 'boss');
            enemies.push(boss);
        }
    }
}

function update(currentTime) {
    if (gameState !== 'playing') return;
    
    deltaTime = currentTime - lastTime;
    lastTime = currentTime;
    
    deltaTime = Math.min(deltaTime, 50);
    
    if (player.invincible) {
        player.invincibleTime -= deltaTime;
        if (player.invincibleTime <= 0) {
            player.invincible = false;
        }
    }
    
    if (keys.left) player.x -= player.speed;
    if (keys.right) player.x += player.speed;
    if (keys.up) player.y -= player.speed;
    if (keys.down) player.y += player.speed;
    
    player.x = Math.max(0, Math.min(GAME_WIDTH - player.width, player.x));
    player.y = Math.max(0, Math.min(GAME_HEIGHT - player.height, player.y));
    
    playerShoot(currentTime);
    
    playerBullets.forEach(bullet => bullet.update());
    playerBullets = playerBullets.filter(bullet => !bullet.isOffScreen());
    
    enemyBullets.forEach(bullet => bullet.update());
    enemyBullets = enemyBullets.filter(bullet => !bullet.isOffScreen());
    
    enemies.forEach(enemy => {
        enemy.update(deltaTime);
        
        const bullets = enemy.shoot(currentTime);
        if (bullets) {
            bullets.forEach(b => enemyBullets.push(b));
        }
    });
    enemies = enemies.filter(enemy => !enemy.isOffScreen());
    
    enemySpawnTimer += deltaTime;
    const spawnInterval = Math.max(500, 2000 - level * 100);
    if (enemySpawnTimer >= spawnInterval) {
        enemySpawnTimer = 0;
        spawnEnemy();
    }
    
    powerUps.forEach(powerUp => powerUp.update(deltaTime));
    powerUps = powerUps.filter(powerUp => !powerUp.isOffScreen());
    
    particles.forEach(particle => particle.update());
    particles = particles.filter(particle => !particle.isDead());
    
    explosions.forEach(explosion => explosion.update());
    explosions = explosions.filter(explosion => !explosion.isDead());
    
    floatingScores.forEach(floatingScore => floatingScore.update());
    floatingScores = floatingScores.filter(floatingScore => !floatingScore.isDead());
    
    updateShake(deltaTime);
    
    const bulletsToRemove = new Set();
    const enemiesToRemove = new Set();
    
    playerBullets.forEach((bullet, bulletIndex) => {
        enemies.forEach((enemy, enemyIndex) => {
            if (!bulletsToRemove.has(bulletIndex) && !enemiesToRemove.has(enemyIndex)) {
                if (checkCollision(bullet, enemy)) {
                    bulletsToRemove.add(bulletIndex);
                    
                    if (enemy.takeDamage(player.bulletPower)) {
                        enemiesToRemove.add(enemyIndex);
                        
                        const centerX = enemy.x + enemy.width / 2;
                        const centerY = enemy.y + enemy.height / 2;
                        
                        createExplosion(
                            centerX,
                            centerY,
                            enemy.color,
                            enemy.type === 'boss' ? 80 : 30
                        );
                        
                        for (let i = 0; i < 15; i++) {
                            const angle = Math.random() * Math.PI * 2;
                            const speed = Math.random() * 5 + 2;
                            particles.push(new Particle(
                                centerX,
                                centerY,
                                enemy.color,
                                speed,
                                angle,
                                40 + Math.random() * 20
                            ));
                        }
                        
                        floatingScores.push(new FloatingScore(
                            centerX,
                            enemy.y - 20,
                            enemy.score,
                            enemy.type === 'boss'
                        ));
                        
                        if (enemy.type === 'boss') {
                            triggerShake(30, 1000);
                        }
                        
                        score += enemy.score;
                        scoreDisplay.textContent = score;
                        updateLevel();
                        
                        if (isEndlessMode) {
                            enemiesKilledInWave++;
                            if (enemiesKilledInWave >= enemiesPerWave) {
                                wave++;
                                waveDisplay.textContent = wave;
                                enemiesKilledInWave = 0;
                                enemiesPerWave = 10 + wave * 2;
                                
                                if (wave % 10 === 0) {
                                    createPowerUp(
                                        GAME_WIDTH / 2 - 12,
                                        -30
                                    );
                                }
                            }
                        }
                        
                        if (Math.random() < 0.2 || enemy.type === 'boss') {
                            createPowerUp(
                                enemy.x + enemy.width / 2 - 12,
                                enemy.y + enemy.height / 2
                            );
                        }
                    }
                }
            }
        });
    });
    
    playerBullets = playerBullets.filter((_, index) => !bulletsToRemove.has(index));
    enemies = enemies.filter((_, index) => !enemiesToRemove.has(index));
    
    if (!player.invincible) {
        const enemyBulletsToRemove = new Set();
        
        enemyBullets.forEach((bullet, index) => {
            if (checkCollision(bullet, player)) {
                enemyBulletsToRemove.add(index);
                playerHit();
            }
        });
        
        enemyBullets = enemyBullets.filter((_, index) => !enemyBulletsToRemove.has(index));
        
        enemies.forEach(enemy => {
            if (checkCollision(enemy, player)) {
                playerHit();
            }
        });
    }
    
    const powerUpsToRemove = new Set();
    powerUps.forEach((powerUp, index) => {
        if (checkCollision(powerUp, player)) {
            collectPowerUp(powerUp);
            powerUpsToRemove.add(index);
        }
    });
    powerUps = powerUps.filter((_, index) => !powerUpsToRemove.has(index));
}

function drawPlayer() {
    if (player.invincible && Math.floor(Date.now() / 100) % 2 === 0) {
        ctx.globalAlpha = 0.5;
    }
    
    ctx.fillStyle = player.color;
    ctx.beginPath();
    ctx.moveTo(player.x + player.width / 2, player.y);
    ctx.lineTo(player.x, player.y + player.height);
    ctx.lineTo(player.x + player.width / 2, player.y + player.height * 0.7);
    ctx.lineTo(player.x + player.width, player.y + player.height);
    ctx.closePath();
    ctx.fill();
    
    ctx.shadowColor = player.color;
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.shadowBlur = 0;
    
    ctx.fillStyle = '#ffaa00';
    const flameHeight = 10 + Math.random() * 8;
    ctx.beginPath();
    ctx.moveTo(player.x + player.width * 0.3, player.y + player.height);
    ctx.lineTo(player.x + player.width / 2, player.y + player.height + flameHeight);
    ctx.lineTo(player.x + player.width * 0.7, player.y + player.height);
    ctx.closePath();
    ctx.fill();
    
    ctx.globalAlpha = 1;
}

function drawBackground(currentTime) {
    const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    gradient.addColorStop(0, '#000033');
    gradient.addColorStop(1, '#000066');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 50; i++) {
        const x = (i * 73 + currentTime * 0.01) % GAME_WIDTH;
        const y = (i * 137 + currentTime * 0.05) % GAME_HEIGHT;
        const size = (Math.sin(currentTime * 0.001 + i) + 1) * 1.5;
        ctx.globalAlpha = 0.3 + Math.sin(currentTime * 0.002 + i) * 0.3;
        ctx.fillRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;
}

function draw(currentTime) {
    ctx.save();
    
    if (shakeIntensity > 0) {
        const shakeX = (Math.random() - 0.5) * shakeIntensity * 2;
        const shakeY = (Math.random() - 0.5) * shakeIntensity * 2;
        ctx.translate(shakeX, shakeY);
    }
    
    drawBackground(currentTime);
    
    particles.forEach(particle => particle.draw());
    explosions.forEach(explosion => explosion.draw());
    powerUps.forEach(powerUp => powerUp.draw());
    playerBullets.forEach(bullet => bullet.draw());
    enemyBullets.forEach(bullet => bullet.draw());
    enemies.forEach(enemy => enemy.draw());
    
    if (gameState === 'playing') {
        drawPlayer();
    }
    
    floatingScores.forEach(floatingScore => floatingScore.draw());
    
    ctx.restore();
}

let enemySpawnTimer = 0;

function startGame() {
    gameState = 'playing';
    score = 0;
    level = 1;
    wave = 1;
    enemiesKilledInWave = 0;
    enemiesPerWave = 10;
    enemySpawnTimer = 0;
    
    if (isEndlessMode) {
        lives = 3;
    } else if (currentDifficulty === 'easy') {
        lives = 5;
    } else if (currentDifficulty === 'hard') {
        lives = 2;
    } else {
        lives = 3;
    }
    
    scoreDisplay.textContent = score;
    livesDisplay.textContent = lives;
    levelDisplay.textContent = level;
    waveDisplay.textContent = wave;
    
    player.x = GAME_WIDTH / 2 - 20;
    player.y = GAME_HEIGHT - 80;
    player.powerLevel = 1;
    player.invincible = true;
    player.invincibleTime = 5000;
    
    playerBullets = [];
    enemyBullets = [];
    enemies = [];
    powerUps = [];
    particles = [];
    explosions = [];
    floatingScores = [];
    
    shakeIntensity = 0;
    shakeDuration = 0;
    
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    lastTime = 0;
    requestAnimationFrame(gameLoop);
}

function gameLoop(currentTime) {
    if (lastTime === 0) {
        lastTime = currentTime;
    }
    
    update(currentTime);
    draw(currentTime);
    
    if (gameState === 'playing') {
        requestAnimationFrame(gameLoop);
    }
}

function gameOver() {
    gameState = 'gameover';
    finalScoreDisplay.textContent = score;
    gameOverScreen.classList.remove('hidden');
}

document.addEventListener('keydown', (e) => {
    switch(e.code) {
        case 'ArrowUp':
        case 'KeyW':
            keys.up = true;
            break;
        case 'ArrowDown':
        case 'KeyS':
            keys.down = true;
            break;
        case 'ArrowLeft':
        case 'KeyA':
            keys.left = true;
            break;
        case 'ArrowRight':
        case 'KeyD':
            keys.right = true;
            break;
        case 'Space':
            keys.space = true;
            e.preventDefault();
            break;
    }
});

document.addEventListener('keyup', (e) => {
    switch(e.code) {
        case 'ArrowUp':
        case 'KeyW':
            keys.up = false;
            break;
        case 'ArrowDown':
        case 'KeyS':
            keys.down = false;
            break;
        case 'ArrowLeft':
        case 'KeyA':
            keys.left = false;
            break;
        case 'ArrowRight':
        case 'KeyD':
            keys.right = false;
            break;
        case 'Space':
            keys.space = false;
            break;
    }
});

startButton.addEventListener('click', startGame);
restartButton.addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    if (isEndlessMode) {
        setDifficulty('endless');
    } else {
        setDifficulty('normal');
    }
});

function setDifficulty(difficulty) {
    currentDifficulty = difficulty;
    isEndlessMode = difficulty === 'endless';
    easyBtn.classList.remove('active');
    normalBtn.classList.remove('active');
    hardBtn.classList.remove('active');
    endlessBtn.classList.remove('active');
    
    if (difficulty === 'easy') {
        easyBtn.classList.add('active');
    } else if (difficulty === 'normal') {
        normalBtn.classList.add('active');
    } else if (difficulty === 'hard') {
        hardBtn.classList.add('active');
    } else if (difficulty === 'endless') {
        endlessBtn.classList.add('active');
    }
}

easyBtn.addEventListener('click', () => setDifficulty('easy'));
normalBtn.addEventListener('click', () => setDifficulty('normal'));
hardBtn.addEventListener('click', () => setDifficulty('hard'));
endlessBtn.addEventListener('click', () => setDifficulty('endless'));

draw(0);
