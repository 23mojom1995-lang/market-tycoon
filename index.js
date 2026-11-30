import "dotenv/config";
import express from "express";
import cors from "cors";
import { PrismaClient } from "@prisma/client";
import { verifyTelegramInitData } from "./telegram.js";

const app = express();
const prisma = new PrismaClient();
app.use(cors({ origin: process.env.WEB_ORIGIN?.split(",") || "http://localhost:5173" }));
app.use(express.json({ limit: "32kb" }));

const products = [
  { id: "wood", name: "Древесина", category: "Сырьё", basePrice: 100 },
  { id: "steel", name: "Сталь", category: "Сырьё", basePrice: 180 },
  { id: "food", name: "Продукты", category: "Товары", basePrice: 70 },
  { id: "furniture", name: "Мебель", category: "Готовая продукция", basePrice: 420 },
  { id: "tools", name: "Инструменты", category: "Готовая продукция", basePrice: 260 }
];

await Promise.all(products.map(p => prisma.product.upsert({
  where: { id: p.id }, update: p, create: p
})));

async function auth(req, res, next) {
  try {
    if (process.env.DEMO_MODE === "true" && req.headers["x-demo-user"] === "demo") {
      req.tgUser = { id: 100000001, first_name: "Демо", username: "demo_player" };
    } else {
      req.tgUser = verifyTelegramInitData(req.headers["x-telegram-init-data"], process.env.BOT_TOKEN);
    }
    next();
  } catch (e) { res.status(401).json({ error: e.message }); }
}

async function getPlayer(tgUser) {
  return prisma.player.upsert({
    where: { telegramId: String(tgUser.id) },
    update: { username: tgUser.username || null, firstName: tgUser.first_name || null },
    create: {
      telegramId: String(tgUser.id), username: tgUser.username || null, firstName: tgUser.first_name || null,
      wallet: { create: { balance: 50000n } }
    },
    include: { wallet: true, company: true }
  });
}
app.get("/api/health", (_req,res)=>res.json({ok:true, service:"market-tycoon-api", version:"0.1.0"}));
app.use("/api", auth);

app.get("/api/me", async (req,res)=>{
  const player = await getPlayer(req.tgUser);
  const inventory = await prisma.inventory.findMany({ where:{playerId:player.id}, include:{product:true} });
  const listings = await prisma.listing.findMany({ where:{status:"OPEN"}, include:{product:true,seller:{include:{company:true}}}, orderBy:{createdAt:"desc"}, take:30 });
  const transactions = await prisma.transaction.findMany({where:{playerId:player.id},orderBy:{createdAt:"desc"},take:10});
  res.json({ player:{id:player.id,firstName:player.firstName,username:player.username,wallet:String(player.wallet.balance),company:player.company}, inventory, listings, transactions, products });
});

app.post("/api/company", async (req,res)=>{
  const name = String(req.body.name || "").trim().slice(0,32);
  const sector = String(req.body.sector || "");
  if(name.length<3 || !["TRADE","PRODUCTION","LOGISTICS","REAL_ESTATE"].includes(sector)) return res.status(400).json({error:"Укажите название (от 3 символов) и отрасль."});
  const player = await getPlayer(req.tgUser);
  if(player.company) return res.status(409).json({error:"У вас уже есть компания."});
  const company = await prisma.company.create({data:{playerId:player.id,name,sector}});
  res.json({company});
});

app.post("/api/listings", async (req,res)=>{
  const player = await getPlayer(req.tgUser);
  const productId = String(req.body.productId || "");
  const quantity = Number(req.body.quantity), unitPrice = Number(req.body.unitPrice);
  if(!Number.isInteger(quantity)||quantity<1||quantity>100000||!Number.isInteger(unitPrice)||unitPrice<1||unitPrice>10000000) return res.status(400).json({error:"Некорректное количество или цена."});
  try {
    const listing = await prisma.$transaction(async tx=>{
      const stock = await tx.inventory.findUnique({where:{playerId_productId:{playerId:player.id,productId}}});
      if(!stock || stock.quantity<quantity) throw new Error("Недостаточно товара на складе.");
      await tx.inventory.update({where:{id:stock.id},data:{quantity:{decrement:quantity}}});
      return tx.listing.create({data:{sellerId:player.id,productId,quantity,unitPrice}});
    });
    res.json({listing});
  } catch(e){res.status(400).json({error:e.message});}
});

app.post("/api/listings/:id/buy", async (req,res)=>{
  const buyer = await getPlayer(req.tgUser);
  try {
    const result = await prisma.$transaction(async tx=>{
      const listing = await tx.listing.findUnique({where:{id:req.params.id}});
      if(!listing || listing.status!=="OPEN") throw new Error("Предложение уже недоступно.");
      if(listing.sellerId===buyer.id) throw new Error("Нельзя купить собственное предложение.");
      const total = BigInt(listing.quantity) * BigInt(listing.unitPrice);
      const fee = total * 2n / 100n;
      const buyerWallet = await tx.wallet.findUnique({where:{playerId:buyer.id}});
      if(buyerWallet.balance < total) throw new Error("Недостаточно средств.");
      const changed = await tx.listing.updateMany({where:{id:listing.id,status:"OPEN"},data:{status:"SOLD",buyerId:buyer.id,soldAt:new Date()}});
      if(changed.count!==1) throw new Error("Предложение уже куплено.");
      await tx.wallet.update({where:{playerId:buyer.id},data:{balance:{decrement:total}}});
      await tx.wallet.update({where:{playerId:listing.sellerId},data:{balance:{increment:total-fee}}});
      await tx.inventory.upsert({
        where:{playerId_productId:{playerId:buyer.id,productId:listing.productId}},
        update:{quantity:{increment:listing.quantity}},
        create:{playerId:buyer.id,productId:listing.productId,quantity:listing.quantity}
      });
      await tx.transaction.createMany({data:[
        {playerId:buyer.id,amount:-total,type:"MARKET_BUY",description:`Покупка ${listing.quantity} ед. товара`},
        {playerId:listing.sellerId,amount:total-fee,type:"MARKET_SELL",description:`Продажа товара за вычетом комиссии`}
      ]});
      return {total:String(total),fee:String(fee)};
    });
    res.json({ok:true,...result});
  } catch(e){res.status(400).json({error:e.message});}
});

app.post("/api/demo/grant-stock", async (req,res)=>{
  if(process.env.DEMO_MODE!=="true") return res.sendStatus(404);
  const player=await getPlayer(req.tgUser);
  const productId=String(req.body.productId||"wood");
  const quantity=Number(req.body.quantity||100);
  if(!products.some(p=>p.id===productId)||!Number.isInteger(quantity)||quantity<1||quantity>1000) return res.status(400).json({error:"Некорректный запрос."});
  const stock=await prisma.inventory.upsert({where:{playerId_productId:{playerId:player.id,productId}},update:{quantity:{increment:quantity}},create:{playerId:player.id,productId,quantity}});
  res.json({stock});
});

app.get("/api/leaderboard", async (_req,res)=>{
  const rows=await prisma.player.findMany({include:{wallet:true,company:true},orderBy:{wallet:{balance:"desc"}},take:20});
  res.json(rows.map((p,i)=>({rank:i+1,name:p.company?.name||p.firstName||"Игрок",balance:String(p.wallet.balance)})));
});

const port=Number(process.env.PORT||3001);
app.listen(port,()=>console.log(`MARKET TYCOON API listening on ${port}`));
