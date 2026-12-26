# -*- coding: utf-8 -*-
"""讲道 31《耶稣在加利利传福音》（马可福音 1:14-39 及平行经文）中英文数据。

结构体与 appdata.sermons.list 条目兼容：
- verse 块：{'type':'verse','zh':{'label','text'},'en':{'label','text'}}
- p / sub 块：{'type':'p'|'sub','zh':'...','en':'...'}
日文、韩文由 tools/add_sermon_31.py 依据中文自动翻译并缓存。
"""

SERMON = {
    "id": "38",
    "no": 31,
    "slug": "耶稣在加利利传福音.html",
    "title": {
        "zh": "耶稣在加利利传福音",
        "en": "Jesus Preaches the Gospel in Galilee",
    },
    "verse": {
        "zh": "日期满了，神的国近了。你们当悔改，信福音。<small>马可福音 1:15</small>",
        "en": "The time is fulfilled, and God’s Kingdom is at hand! Repent, and believe in the Good News.<small>Mark 1:15</small>",
    },
    "verseText": {
        "zh": "说：“日期满了，神的国近了。你们当悔改，信福音！”",
        "en": "and saying, “The time is fulfilled, and God’s Kingdom is at hand! Repent, and believe in the Good News!”",
    },
    "verseRef": "马可福音 1:15",
    "summary": {
        "zh": "以马可福音 1:14-39 及平行经文为脉络，讲耶稣在加利利传悔改的福音：悔改不只是认罪，更是理性、情感和意志上转向神；在海边呼召彼得、安德烈、雅各和约翰；在迦百农用权柄教导并赶鬼；医治彼得的岳母和许多病人；又在天亮前到旷野祷告，继续往邻近乡村和各会堂传道。最后勉励信徒自己要有真实的悔改，回应耶稣的呼召，在生活中实践并传扬祂的教导，活出神话语中的权柄和能力。",
        "en": "Following Mark 1:14-39 and its parallel passages, this sermon presents Jesus preaching the gospel of repentance in Galilee: repentance is not only confessing sin but turning to God in mind, emotion, and will; Jesus calls Peter, Andrew, James, and John by the sea; teaches and casts out demons with authority in Capernaum; heals Peter’s mother-in-law and many sick people; and rises before dawn to pray in a solitary place before continuing to preach in neighboring towns and synagogues. It closes by urging believers to have true repentance themselves, answer Jesus’ call, practice and pass on His teaching, and live out the authority and power of God’s word.",
    },
    "tags": ["悔改", "呼召门徒", "权柄", "传福音"],
    "body": [
        {
            "id": "scripture",
            "title": {
                "zh": "经文 · 马可福音 1:14-15",
                "en": "Scripture · Mark 1:14-15",
            },
            "blocks": [
                {
                    "type": "verse",
                    "zh": {
                        "label": "圣经 · 马可福音 1:14-15",
                        "text": "【可1:14】约翰下监以后，耶稣来到加利利，宣传神的福音，<br>【可1:15】说：“日期满了，神的国近了。你们当悔改，信福音！”",
                    },
                    "en": {
                        "label": "Scripture · Mark 1:14-15",
                        "text": "14 Now after John was taken into custody, Jesus came into Galilee, preaching the Good News of God’s Kingdom,<br>15 and saying, “The time is fulfilled, and God’s Kingdom is at hand! Repent, and believe in the Good News.”",
                    },
                }
            ],
        },
        {
            "id": "one",
            "title": {
                "zh": "一、耶稣在加利利传悔改的福音",
                "en": "1. Jesus Preaches the Gospel of Repentance in Galilee",
            },
            "blocks": [
                {
                    "type": "p",
                    "zh": "在约翰被邪恶的希律王关入监狱以后，耶稣就从拿撒勒去到加利利这个地方去传福音，耶稣说：“日期满了，神的国近了！你们当悔改，信福音。”",
                    "en": "After John was imprisoned by the evil King Herod, Jesus went from Nazareth to Galilee to preach the gospel. Jesus said, “The time is fulfilled, and the kingdom of God is at hand! Repent, and believe in the gospel.”",
                },
                {
                    "type": "p",
                    "zh": "耶稣传的福音是悔改的福音，我们之前说，约翰传的是“悔改赦罪”。耶稣传悔改的福音，和约翰是一致的。我们说过，“悔改是心思意念改变”。不只是停留在改变行为、约束行为。",
                    "en": "The gospel Jesus preached was a gospel of repentance. We said before that John preached “repentance for the forgiveness of sins.” Jesus’ preaching of the gospel of repentance was consistent with John’s. We have said that “repentance is a change of mind and heart”—not merely changing or restraining outward behavior.",
                },
                {
                    "type": "p",
                    "zh": "我们中间有朋友问：“那如果认罪之后又犯了，怎么说呢？”首先，我们人真的是软弱啊，被肉体辖制去做内心不情愿去做的事。",
                    "en": "Some among us have asked, “What if someone sins again after confessing?” First, we really are weak; we are dominated by the flesh and do things our hearts do not want to do.",
                },
                {
                    "type": "verse",
                    "zh": {
                        "label": "圣经 · 罗马书 7:24",
                        "text": "【罗7:24】我真是苦啊！谁能救我脱离这取死的身体呢？",
                    },
                    "en": {
                        "label": "Scripture · Romans 7:24",
                        "text": "24 What a wretched man I am! Who will deliver me out of the body of this death?",
                    },
                },
                {
                    "type": "p",
                    "zh": "其实，“悔改”不是你说：“主啊，我犯了什么罪，请你赦免我！”我们认罪上帝会赦免我们。",
                    "en": "Actually, “repentance” is not merely saying, “Lord, I have sinned; please forgive me!” When we confess our sins, God forgives us.",
                },
                {
                    "type": "verse",
                    "zh": {
                        "label": "圣经 · 约翰一书 1:9",
                        "text": "【约壹1:9】我们若认自己的罪，　神是信实的，是公义的，必要赦免我们的罪，洗净我们一切的不义；",
                    },
                    "en": {
                        "label": "Scripture · 1 John 1:9",
                        "text": "9 If we confess our sins, he is faithful and righteous to forgive us the sins, and to cleanse us from all unrighteousness.",
                    },
                },
                {
                    "type": "p",
                    "zh": "但是“悔改”不是“认罪”，“悔改”是心思意念从罪恶中转向神。悔改包括理性和意志上的改变，我们每个人的理性、情感、意志上的反应都不一样，但都需要我们弃绝罪、转向神。",
                    "en": "But “repentance” is not “confession”; repentance is turning the mind and heart away from sin toward God. Repentance includes a change in both reason and will. Our rational, emotional, and volitional responses differ from person to person, but all of us must renounce sin and turn to God.",
                },
                {
                    "type": "p",
                    "zh": "我们说，我们认罪，神就赦免我们的罪。但是如果我们不弃绝罪，转头又去犯罪，我们还是会被罪辖制和捆绑。也就是说，我们上一次的认罪并不能代表我们这一次犯罪没有关系了。换句话说，我们重复犯罪的时候，我们之前认罪在这一次犯罪是没有果效的。",
                    "en": "We say that when we confess our sins, God forgives them. But if we do not renounce sin and turn back to it again, we will still be dominated and bound by sin. That is, our previous confession does not mean that our present sin no longer matters. In other words, when we repeat a sin, our earlier confession has no effect on this present sin.",
                },
                {
                    "type": "p",
                    "zh": "我们说，“悔改”是心思意念的改变。但“悔改”同样也需要意志上的决定。就是在认罪的基础上，你需要用意志选择你理性上的转变。",
                    "en": "We say that “repentance” is a change of mind and heart. But repentance also requires a decision of the will. That is, on the basis of confession, you must use your will to choose the change your reason has recognized.",
                },
                {
                    "type": "p",
                    "zh": "我认为真实的悔改是超越情感和理性的意志上的改变。理性上知道自己不对、需要改变还不够，还需要情感和意志的降服。缺乏意志上的改变，悔改永远不会到位。",
                    "en": "I believe true repentance is a change of the will that goes beyond emotion and reason. Knowing in your reason that you are wrong and need to change is not enough; your emotions and will must also surrender. Without a change of the will, repentance will never be complete.",
                },
                {
                    "type": "p",
                    "zh": "耶稣说：“你们应当悔改。”这不是你的选修课程，而是每个基督徒的必修课程。当我们的情感、理性和意志一同开始转变，这才是悔改。",
                    "en": "Jesus said, “You must repent.” This is not an elective course for you; it is a required course for every Christian. When our emotions, reason, and will begin to change together—that is repentance.",
                },
            ],
        },
        {
            "id": "two",
            "title": {
                "zh": "二、耶稣在加利利海边呼召门徒",
                "en": "2. Jesus Calls Disciples by the Sea of Galilee",
            },
            "blocks": [
                {
                    "type": "p",
                    "zh": "我们之前讲过，在福音书当中的湖和海都是指的加利利海，它是一个内陆湖。而耶稣在服侍的三年半的时间，大部分都是围绕加利利海，在周边的地区来传道。",
                    "en": "We have said before that in the Gospels, both “lake” and “sea” refer to the Sea of Galilee, which is an inland lake. During the three and a half years of Jesus’ ministry, He spent most of His time around the Sea of Galilee, preaching in the surrounding regions.",
                },
                {
                    "type": "p",
                    "zh": "那耶稣在呼召西门、安德烈、雅各和约翰，就是在加利利海边的时候。那因为这几个门徒都是渔夫，所以耶稣在海边很自然地就会遇见他们。",
                    "en": "Jesus called Simon, Andrew, James, and John by the Sea of Galilee. Because these disciples were fishermen, it was natural for Jesus to meet them by the sea.",
                },
                {
                    "type": "p",
                    "zh": "那你和我传福音，我们去到什么地方，就会遇见什么样的人群。所以我想这个可能也是我们传福音的时候需要考虑，我们需要向谁传福音。这样我们就会知道我们的目标人群，或者我们将要赢得怎样的人群。",
                    "en": "Where you and I go to preach the gospel determines the kind of people we meet. So I think this is something we also need to consider when preaching the gospel: to whom do we need to preach? In this way we will know our target people—or the kind of people we are going to win.",
                },
                {
                    "type": "p",
                    "zh": "当然最重要的是神要把什么样的人带到我们面前。在门徒训练的课程里面说到，你要相信，你所遇到的人，就是神要带给你传福音的人。",
                    "en": "Of course, the most important thing is what kind of people God brings before us. In the discipleship training course it says: you must believe that the people you meet are the people God has brought to you to receive the gospel.",
                },
                {
                    "type": "p",
                    "zh": "其实这个故事我们之前有分享过，结合《马太福音》和《路加福音》来看。就是耶稣在加利利海边，有很多人要听耶稣讲道。耶稣就看到彼得跟安德烈在一条船上捕鱼，然后雅各跟约翰在另外一条船上捕鱼。",
                    "en": "We have shared this story before, looking at it together with Matthew and Luke. Jesus was by the Sea of Galilee, and many people wanted to hear Him teach. Jesus saw Peter and Andrew fishing from one boat, and James and John fishing from another boat.",
                },
                {
                    "type": "p",
                    "zh": "耶稣就上了彼得的船，要彼得把船开到水深之处，然后下网打鱼。我们应该记得彼得说什么。彼得说：“夫子，我们整夜劳力，并没有打着什么。但依从你的话，我就下网。”",
                    "en": "Jesus got into Peter’s boat and told Peter to put out into the deep water and let down the nets for a catch. We should remember what Peter said: “Master, we worked all night and caught nothing; but at your word I will let down the net.”",
                },
                {
                    "type": "p",
                    "zh": "我们有没有像彼得一样顺服耶稣的话语？我们愿意听耶稣的话语吗？还是更相信自己的经验？当然从我们人的本性来说，我们肯定是更相信自己的经验。但是神的话语肯定比我们的经验更好。",
                    "en": "Are we obedient to Jesus’ words as Peter was? Are we willing to listen to Jesus’ words? Or do we trust our own experience more? Of course, by human nature we certainly trust our own experience more. But God’s word is surely better than our experience.",
                },
                {
                    "type": "p",
                    "zh": "彼得因为听从耶稣的话，他就打了非常多的鱼。甚至需要隔壁的船来帮助他。这一网鱼的重量，差一点叫他的船沉没。所以需要招呼另外一只船上的渔夫来帮忙。然后这一网的鱼装满了两只渔船。他们捕鱼，因为耶稣的恩典，从一无所获到赚翻了。",
                    "en": "Because Peter obeyed Jesus’ words, he caught a huge number of fish—so many that they needed help from the other boat. The weight of that catch nearly sank his boat, so they called the fishermen in the other boat to help. Then the catch filled both boats. Because of Jesus’ grace, their fishing went from catching nothing to an overwhelming catch.",
                },
                {
                    "type": "p",
                    "zh": "所以彼得开始认识到耶稣的特殊性。彼得说：“主啊，离开我，我是个罪人！”在这个神迹当中，耶稣对彼得说：“不要怕！从今以后你要得人了。”",
                    "en": "So Peter began to recognize who Jesus truly was. Peter said, “Depart from me, Lord, for I am a sinful man!” In this miracle, Jesus said to Peter, “Do not be afraid. From now on you will catch people.”",
                },
                {
                    "type": "p",
                    "zh": "就是在这种情况下，耶稣呼召了彼得和安德烈，还有雅各跟约翰，成为了最忠实的门徒。那当你的生命开始经历到耶稣是又真又活的上帝，或者你经历到医治，经历到神迹的时候，你有没有将你的生命交给耶稣呢？还是说你自己跟随自己就好了？",
                    "en": "In this situation Jesus called Peter and Andrew, along with James and John, to become His most devoted disciples. When your life begins to experience Jesus as the true and living God, or when you experience healing and miracles, have you surrendered your life to Jesus? Or do you say you will just follow yourself?",
                },
            ],
        },
        {
            "id": "three",
            "title": {
                "zh": "三、耶稣在迦百农用新道理赶鬼",
                "en": "3. Jesus Casts Out a Demon in Capernaum with a New Teaching",
            },
            "blocks": [
                {
                    "type": "p",
                    "zh": "迦百农是属于加利利的一个地方，耶稣呼召了门徒彼得一行人之后，就来到了迦百农，在安息日就到会堂里去教导人们神的话语。然后大家就都很好奇，耶稣的教导，像一个有权柄的人，而不像一个文士。",
                    "en": "Capernaum was a town in Galilee. After Jesus called Peter and the others, He came to Capernaum, and on the Sabbath He went into the synagogue and taught the people God’s word. Everyone was amazed, because Jesus taught like someone with authority, not like the scribes.",
                },
                {
                    "type": "p",
                    "zh": "文士就是专门教导圣经的专业人士，但圣经说当时听到的人觉得耶稣很有权柄，不像这个专业教导圣经的人。你知道很多有学问的博士，他们都是很有文化，在所在的领域很有研究。",
                    "en": "The scribes were professionals who specialized in teaching the Scriptures, yet the Bible says those who heard Him felt Jesus had great authority, unlike the professional teachers of Scripture. You know that many learned doctors are cultured people with deep expertise in their fields.",
                },
                {
                    "type": "p",
                    "zh": "好像在很多学校里教授哲学的这些老师，他们很有学问，但是学生不一定喜欢听他们的课。他们很有学问，但很多人在课堂上打瞌睡。而耶稣的教导很有权柄的意思是什么？就是会让人不由自主地非常地信服，想要去听，想要去遵守。",
                    "en": "It is like philosophy professors in many schools: they are very learned, but students do not necessarily enjoy their lectures. They are knowledgeable, yet many students doze off in class. What does it mean that Jesus’ teaching had authority? It means people were irresistibly convinced and wanted to listen and obey.",
                },
                {
                    "type": "p",
                    "zh": "就在这个时候，会堂里有一个污鬼附在人里头，他不太情愿耶稣这样教导人天国的道理。他就大声喊叫起来。",
                    "en": "At that moment there was a man in the synagogue possessed by an unclean spirit. The spirit was unwilling for Jesus to teach the things of God’s kingdom this way, and it cried out with a loud voice.",
                },
                {
                    "type": "verse",
                    "zh": {
                        "label": "圣经 · 马可福音 1:24",
                        "text": "【可1:24】“拿撒勒人耶稣，我们与你有什么相干？你来灭我们吗？我知道你是谁，乃是　神的圣者。”",
                    },
                    "en": {
                        "label": "Scripture · Mark 1:24",
                        "text": "24 saying, “Ha! What do we have to do with you, Jesus, you Nazarene? Have you come to destroy us? I know you who you are: the Holy One of God!”",
                    },
                },
                {
                    "type": "p",
                    "zh": "耶稣对他的回应是什么？就是安静，从这个人身上出来。",
                    "en": "How did Jesus answer it? “Be quiet, and come out of him.”",
                },
                {
                    "type": "p",
                    "zh": "然后污鬼就叫那个人抽风，然后大声地喊叫，从这个人身上出来了。这个时候大家就更加地惊奇了。因为在耶稣之前，从来没有人用权柄吩咐污鬼出去。所以这也越发显得耶稣是有权柄的，他们就说，哎，这是什么新道理啊？",
                    "en": "Then the unclean spirit convulsed the man, cried out with a loud voice, and came out of him. At this everyone was even more amazed, because before Jesus no one had commanded unclean spirits to come out with authority. This made Jesus’ authority even more evident, and they said, “What is this new teaching?”",
                },
                {
                    "type": "verse",
                    "zh": {
                        "label": "圣经 · 马可福音 1:27",
                        "text": "【可1:27】众人都惊讶，以致彼此对问说：“这是什么事？是个新道理啊！他用权柄吩咐污鬼，连污鬼也听从了他。”",
                    },
                    "en": {
                        "label": "Scripture · Mark 1:27",
                        "text": "27 They were all amazed, so that they questioned among themselves, saying, “What is this? A new teaching? For with authority he commands even the unclean spirits, and they obey him!”",
                    },
                },
                {
                    "type": "p",
                    "zh": "权柄是什么？百夫长很清楚地表明出来了。",
                    "en": "What is authority? The centurion made it very clear.",
                },
                {
                    "type": "verse",
                    "zh": {
                        "label": "圣经 · 马太福音 8:9",
                        "text": "【太8:9】因为我在人的权下，也有兵在我以下，对这个说，‘去’，他就去；对那个说，‘来’，他就来；对我的仆人说，‘你作这事’，他就去作。",
                    },
                    "en": {
                        "label": "Scripture · Matthew 8:9",
                        "text": "9 For I am also a man under authority, having under myself soldiers. I tell this one, ‘Go,’ and he goes; and tell another, ‘Come,’ and he comes; and tell my servant, ‘Do this,’ and he does it.”",
                    },
                },
                {
                    "type": "p",
                    "zh": "权柄就是耶稣讲道的时候，大家会很愿意去听。甚至污鬼也不得不听耶稣的话语。圣经是神的话语，为什么专业教导圣经的文士在教导圣经的时候，没有权柄？而耶稣教导圣经就有权柄呢？",
                    "en": "Authority means that when Jesus preached, people were very willing to listen—even the unclean spirits had to obey His words. The Bible is God’s word; why did the scribes, who professionally taught the Bible, lack authority when they taught it, while Jesus had authority when He taught the Bible?",
                },
                {
                    "type": "p",
                    "zh": "同样都是神的话，为什么耶稣教导就有权柄？我觉得一方面，耶稣是神的儿子。当然也不是说，除了耶稣以外，教导圣经就都没有权柄。因为门徒们也跟耶稣一样，表现出来医病赶鬼的权柄和能力。",
                    "en": "It was the same word of God—why did Jesus’ teaching have authority? I think one reason is that Jesus is the Son of God. Of course, this does not mean that no one except Jesus has authority when teaching the Bible, because the disciples also, like Jesus, demonstrated authority and power in healing the sick and casting out demons.",
                },
                {
                    "type": "p",
                    "zh": "所以耶稣跟门徒一定有共通之处，第一，他们都传讲天国的福音。第二，他们都愿意用生命来实践圣经的话语。所以今天我们要想拥有从天上而来的权柄，我们需要传讲天国的福音，我们也要开始来实践圣经的话语，遵守圣经的话语。这样我们里面就必然会带出天上的权柄。",
                    "en": "So Jesus and the disciples must have had something in common. First, they all preached the gospel of the kingdom. Second, they were all willing to practice the words of Scripture with their lives. So today, if we want to have authority from heaven, we need to preach the gospel of the kingdom, and we must begin to practice and obey the words of Scripture. Then authority from heaven will surely flow from within us.",
                },
            ],
        },
        {
            "id": "four",
            "title": {
                "zh": "四、耶稣医治彼得的岳母和许多病人",
                "en": "4. Jesus Heals Peter’s Mother-in-Law and Many Sick People",
            },
            "blocks": [
                {
                    "type": "p",
                    "zh": "耶稣在会堂里传天国的福音，并把污鬼赶出去之后，就来到了彼得的家里。而这个时候，彼得的岳母正得了流感发高烧。圣经说，耶稣来到彼得岳母面前，拉着她的手，她的热病就退去了。彼得的岳母开始服事众人，我想应该是为他们做饭之类的。",
                    "en": "After Jesus preached the gospel of the kingdom in the synagogue and cast out the unclean spirit, He came to Peter’s house. At that time Peter’s mother-in-law was sick with a high fever. The Bible says Jesus came to her, took her by the hand, and her fever left her. Peter’s mother-in-law began to serve them—I think perhaps cooking for them and the like.",
                },
                {
                    "type": "p",
                    "zh": "附近的邻居们听说耶稣有权柄去赶鬼和医治病人，就把周围所有生病的和被鬼附的，都带到耶稣面前来。圣经说，全城的人都聚集在彼得的门口。然后耶稣就医好各样的病，赶出许多的鬼。",
                    "en": "When the neighbors heard that Jesus had authority to cast out demons and heal the sick, they brought all the sick and demon-possessed from the surrounding area to Jesus. The Bible says the whole city gathered at Peter’s door. Then Jesus healed many diseases and cast out many demons.",
                },
                {
                    "type": "p",
                    "zh": "每一次污鬼想要说话，包括在会堂里，污鬼想要说出耶稣的身份，耶稣都禁止污鬼说话。对我们基督徒而言，我们如果想要了解一些事，我们需要去寻求神，而不是听污鬼说什么。",
                    "en": "Whenever the unclean spirits wanted to speak—including in the synagogue, when they wanted to reveal Jesus’ identity—Jesus forbade them to speak. For us Christians, if we want to understand something, we need to seek God, not listen to what unclean spirits say.",
                },
                {
                    "type": "p",
                    "zh": "从鬼那里获取什么知识和信息，圣经称这个行为叫交鬼，用现在的言语来说，就是通灵，这是被圣经明令禁止的。",
                    "en": "Getting knowledge or information from demons is called “consulting the dead” in the Bible—in today’s language, communicating with spirits—and the Bible explicitly forbids it.",
                },
                {
                    "type": "p",
                    "zh": "我们需要听神的话，我们也需要阅读圣经，我们不是听从污鬼的声音。污鬼通常是用半真半假的方式引人到灭亡的道路，圣经说魔鬼是谎言之父。",
                    "en": "We need to listen to God’s word and read the Bible; we are not to listen to the voices of unclean spirits. Unclean spirits usually use half-truths and half-lies to lead people down the path to destruction. The Bible says the devil is the father of lies.",
                },
            ],
        },
        {
            "id": "five",
            "title": {
                "zh": "五、耶稣在旷野祷告并在各会堂传天国的福音",
                "en": "5. Jesus Prays in a Solitary Place and Preaches in the Synagogues",
            },
            "blocks": [
                {
                    "type": "p",
                    "zh": "第二天凌晨的时候，天还没亮，耶稣就到旷野当中去专心地祷告。然后彼得就和跟随耶稣的人都去找耶稣啊。他们找到耶稣之后就说，耶稣啊，你怎么在这里啊？大家都在找你啊。",
                    "en": "In the early hours of the next day, before dawn, Jesus went into a solitary place to pray. Then Peter and those who were with Jesus went to look for Him. When they found Him, they said, “Jesus, why are you here? Everyone is looking for you.”",
                },
                {
                    "type": "p",
                    "zh": "之所以很多人来寻找耶稣，是因为耶稣在迦百农一带医病赶鬼，带下很大的名声。",
                    "en": "Many people were looking for Jesus because He had healed the sick and cast out demons around Capernaum and had become widely known.",
                },
                {
                    "type": "verse",
                    "zh": {
                        "label": "圣经 · 马可福音 1:38",
                        "text": "【可1:38】耶稣对他们说：“我们可以往别处去，到邻近的乡村，我也好在那里传道，因为我是为这事出来的。”",
                    },
                    "en": {
                        "label": "Scripture · Mark 1:38",
                        "text": "38 He said to them, “Let’s go elsewhere into the next towns, that I may preach there also, because I came out for this reason.”",
                    },
                },
                {
                    "type": "p",
                    "zh": "之后耶稣就在加利利很多的会堂里传道，并且在各个地方医病赶鬼。",
                    "en": "After that Jesus preached in many synagogues throughout Galilee, healing the sick and casting out demons in various places.",
                },
                {
                    "type": "p",
                    "zh": "耶稣并没有趁热打铁，耶稣不是说，这么多人来跟随我，我就在这里扎下根来传道好了。人的称赞和拥护，有时候也是一个试验。因为人都喜欢别人的拥戴，但如果耶稣只停留在迦百农，他就没有办法走遍加利利去传道。",
                    "en": "Jesus did not strike while the iron was hot. He did not say, “So many people are following me; I will just settle down here and preach.” Human praise and popularity can sometimes be a test, because everyone likes to be admired; but if Jesus had stayed only in Capernaum, He could not have gone throughout Galilee to preach.",
                },
                {
                    "type": "p",
                    "zh": "今天我们主要看的经文是耶稣传讲悔改的福音。然后耶稣在海边呼召门徒，让门徒经历到他的大能，然后去呼召他们。在之后就是耶稣用权柄来讲道和赶鬼。我们通常以为说赶鬼需要权柄，讲道需要知识。这段经文给我们看见，赶鬼要用权柄，讲道也要用权柄。之后耶稣医治彼得的岳母和很多的病人。但耶稣并没有停留在人群当中，而是另外去其他地方来传福音、传道。",
                    "en": "The main Scripture we looked at today is Jesus preaching the gospel of repentance. Then Jesus called disciples by the sea, letting them experience His power before calling them. After that, Jesus taught and cast out demons with authority. We usually think casting out demons requires authority while preaching requires knowledge. This passage shows us that casting out demons requires authority, and preaching also requires authority. Then Jesus healed Peter’s mother-in-law and many sick people. But Jesus did not stay among the crowds; instead He went elsewhere to preach the gospel and teach.",
                },
                {
                    "type": "p",
                    "zh": "但愿我们也能够传悔改的福音。首先我们自己要有真实的悔改，也愿意回应耶稣对我们生命的呼召，在自己的生活当中去实践耶稣的教导，遵守耶稣的话语，并且去传递耶稣的教导。就是去传福音，带领人去跟随耶稣。愿我们也能够活出神话语中的权柄和能力。",
                    "en": "May we also preach the gospel of repentance. First, we ourselves must have true repentance, and be willing to answer Jesus’ call on our lives, practice Jesus’ teaching in our daily lives, obey His words, and pass on His teaching—that is, preach the gospel and lead people to follow Jesus. May we also live out the authority and power of God’s word.",
                },
            ],
        },
    ],
}